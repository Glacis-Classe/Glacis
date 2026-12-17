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
import { $, el, html } from "../coeur/page.js";
import { maintenant } from "../coeur/temps.js";
import { afficherVue, montrerJournee, vue } from "../coeur/vues.js";
import { etapesConsigne, pictoConsigne } from "../documents/consignes.js";
import { lireFichierClasse, Pdf } from "../documents/documents.js";
import { FenDoc } from "../documents/fenetre-document.js";
import { docxHtml } from "../documents/word-html.js";
import { coursDouble } from "../eleves/eleves-et-appel.js";
import { etatJournee } from "./deroule.js";
import { autresNiveaux, enMemeTemps } from "./edt-modele.js";
import { SeancesLiees } from "./seances-liees.js";
import { Minuteur } from "../outils/minuteur.js";

/** les pictogrammes des documents joints : dessinés, comme le reste de l'appli (11 novembre 2026 : plus d'émojis) */
/** @type {Object<string, string>} */
const RESS_IC = { consignes: svg("liste"), doc: svg("fichier"), site: svg("globe") };
/** pictogramme d'une pièce jointe ; une séance liée prend celui du tableau ou des rituels (journee/seances-liees.js) */
const iconeDeRessourceHtml = ressource => {
  if (ressource.type === "seance") return SeancesLiees.iconeHtml(ressource);
  if (ressource.type === "fiche") return svg("fichePrep");
  return RESS_IC[ressource.type] || RESS_IC.doc;
};
/* le facteur de zoom d'un appui sur « + » (1,25) ou « − » (0,8), entre 0,4 et 3 ; « 0 » revient à 1 */
function zoomApres(zoom, sens) {
  if (!sens) return 1;
  return Math.max(0.4, Math.min(3, zoom * (sens > 0 ? 1.25 : 0.8)));
}
/* la pastille d'une activité menée en même temps : « ∥ » en parallèle, sinon son niveau */
function pastilleDOrigineHtml(origine) {
  if (!origine) return "";
  const marque = origine.parallele ? "∥" : origine.niveau || "";
  return html`<span class="pastilleNiveau${origine.parallele ? " pastilleParallele" : ""}">${marque}</span> `;
}
/** La visualisation d'une pièce jointe : ouvrir (consignes et documents en fenêtre, site dans sa fenêtre, séance, fiche), libelle, fichier. */
const Visu = {
  /* les fiches de préparation (preparer/fiches-preparation.js) s'inscrivent ici : titre d'une fiche jointe, l'ouvrir en
     fenêtre (ce module n'importe pas Préparer) */
  fiches: null,
  /** Les fiches de préparation s'inscrivent. @param {{trouver: function(string): ?object, ouvrirFenetre: function(string): void}} fonction */
  declarerFiches(fonction) {
    this.fiches = fonction;
  },
  item: null,
  z: 1,
  /** Crée le bouton des ressources. */
  bouton() {
    let bouton = $("#sbVisu");
    if (bouton) return bouton;
    bouton = el(
      "button",
      {
        class: "boutonLateral sbVisu hidden",
        id: "sbVisu",
        "data-act": "visu",
        title: "Visualisation : le document ou les consignes ouverts depuis l'Accueil",
      },
      html`${html.brut(svg("loupe", "iconeSvg"))}<span>Visualisation</span><i class="fermerVisualisation" title="Fermer la visualisation">✕</i>`
    );
    $('#side [data-act="journee"]')?.after(bouton);
    Navigation.habiller(bouton);
    bouton.onclick = evenement => {
      if (evenement.target.closest(".fermerVisualisation")) return this.fermer();
      this.montrer();
    };
    return bouton;
  },
  /** Donne le libellé d'une ressource. */
  libelle(ressource) {
    if (ressource.type === "fiche")
      return this.fiches.trouver(ressource.id)?.titre || ressource.nom || "Fiche de préparation";
    if (ressource.type === "consignes") return ressource.titre || "Consignes";
    if (ressource.type === "site") return ressource.nom || ressource.url;
    if (ressource.type === "seance") return ressource.nom || "Séance";
    return (ressource.nom || "Document").replace(/\.[^.]+$/, "");
  },
  /* ouvrir une ressource (r) d'une activité (s) */
  /* consignes et documents joints s'ouvrent en fenêtre (FenDoc, fenetres.js) ; un site garde sa propre fenêtre du navigateur */
  async ouvrir(ressource, creneau) {
    if (ressource.type === "site") return ouvrirFenetre({ nom: ressource.nom || "site", url: ressource.url });
    if (ressource.type === "seance") return SeancesLiees.ouvrir(ressource);
    if (ressource.type === "fiche") return this.fiches.ouvrirFenetre(ressource.id); // preparer/fiches-preparation.js
    return FenDoc.ouvrir({ ...ressource, activite: creneau?.titre || "" });
  },
  montrer() {
    if (this.item) afficherVue("visu");
  },
  /** Ferme la visionneuse. */
  fermer() {
    this.item = null;
    $("#sbVisu")?.classList.add("hidden");
    $("#vzZone").innerHTML = "";
    $("#vzBar").innerHTML = "";
    if (vue === "visu") montrerJournee();
  },
  /* un document joint, rangé dans le dossier de la classe */
  async fichier(chemin) {
    return lireFichierClasse(chemin);
  },
  /** Dessine la barre d'outils de la visionneuse. */
  barre() {
    const ressource = this.item,
      barre = $("#vzBar");
    const iconeHtml = RESS_IC[ressource.type] || RESS_IC.doc;
    const activite = ressource.activite && html` <span class="small">· ${ressource.activite}</span>`;
    const boutonsDeZoom =
      ressource.type === "doc" &&
      html`<button class="btn" data-zoom="-1" title="Plus petit">${html.brut(svg("zoomMoins"))}</button>\
<button class="btn" data-zoom="0" title="Toute la largeur">Largeur</button>\
<button class="btn" data-zoom="1" title="Plus grand">${html.brut(svg("zoomPlus"))}</button>`;
    barre.innerHTML = html`<span class="titreVisualisation">${html.brut(iconeHtml)} <b>${this.libelle(ressource)}</b>${activite}</span><span style="flex:1"></span>
      ${boutonsDeZoom}
      <button class="btn" id="boutonRetourAccueil">${html.brut(svg("precedent"))} Accueil</button>\
<button class="btn" id="boutonFermerVisualisation" title="Fermer la visualisation">${html.brut(svg("fermer"))} Fermer</button>`;
    barre.querySelectorAll("[data-zoom]").forEach(
      element =>
        (element.onclick = () => {
          const k = +element.dataset.zoom;
          this.z = zoomApres(this.z, k);
          this.rendre(true);
        })
    );
    $("#boutonRetourAccueil", barre).onclick = () => montrerJournee();
    $("#boutonFermerVisualisation", barre).onclick = () => this.fermer();
  },
  /** Dessine le contenu de la visionneuse. */
  async rendre(zoom) {
    const ressource = this.item,
      zone = $("#vzZone");
    if (!ressource) return;
    this.barre();
    if (ressource.type === "consignes") {
      const etapes = etapesConsigne(ressource.texte);
      const liste = etapes.length
        ? etapes.map(
            etape =>
              html`<li><span class="pictoEtapeAutonomie">${html.brut(svg(pictoConsigne(etape)))}</span><span>${etape}</span></li>`
          )
        : html`<li class="vide">Pas de consigne écrite.</li>`;
      zone.innerHTML = html`<div class="visualisationAutonomie"><ol class="etapesAutonomie">${liste}</ol></div>`;
      return;
    }
    // un document : PDF, Word ou image, lu dans le dossier de la classe
    if (!zoom) zone.innerHTML = html`<div class="docMsg">Ouverture…</div>`;
    try {
      const fichier = ressource.fichier instanceof Blob ? ressource.fichier : await this.fichier(ressource.chemin);
      if (/\.pdf$/i.test(ressource.nom)) return this.pdf(zone, await fichier.arrayBuffer(), zoom);
      if (/\.docx$/i.test(ressource.nom)) {
        if (zoom) {
          $(".vzWord", zone)?.style.setProperty("--vz", String(this.z));
          return;
        }
        const documentHtml = await docxHtml(await fichier.arrayBuffer());
        zone.innerHTML = html`<div class="vzWordF"><div class="vzWord" style="--vz:${this.z}">${html.brut(documentHtml)}</div></div>`;
        return;
      }
      if (/\.(png|jpe?g|gif|webp|svg)$/i.test(ressource.nom)) {
        const adresse = URL.createObjectURL(fichier);
        zone.innerHTML = html`<div class="vzImg"><img src="${adresse}" alt="${ressource.nom}" style="max-width:${100 * this.z}%"></div>`;
        // l'image affichée garde ses pixels : l'adresse blob: est libérée dès qu'elle est chargée (ou refusée)
        const image = $(".vzImg img", zone);
        image.onload = image.onerror = () => URL.revokeObjectURL(adresse);
        return;
      }
      zone.innerHTML = html`<div class="docMsg">Ce type de fichier ne peut pas être affiché ici.</div>`;
    } catch (e) {
      zone.innerHTML = html`<div class="docMsg">Document introuvable ou illisible (${ressource.nom || ""}). \
Il a peut-être été déplacé du dossier « documents/journee ».</div>`;
    }
  },
  /* PDF : toutes les pages, l'une sous l'autre, à la largeur de l'écran (× zoom) */
  async pdf(zone, buf, zoom) {
    if (!(await Pdf.charger())) throw new Error("lecteur PDF absent");
    const anc = $(".vzPdf", zone),
      doc = await Pdf.ouvrir(buf),
      defilement = zoom && anc ? anc.scrollTop / Math.max(1, anc.scrollHeight) : 0;
    const pixels =
      zoom && anc && anc.scrollWidth > anc.clientWidth ? (anc.scrollLeft + anc.clientWidth / 2) / anc.scrollWidth : 0.5;
    const box = el("div", { class: "vzPdf" });
    zone.innerHTML = "";
    zone.append(box);
    FenDoc.panoramique(box);
    const largeurCible = Math.max(300, (zone.clientWidth - 60) * this.z),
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
/* ceux de l'activité en cours, puis ceux des activités du même moment (en parallèle ∥, autres niveaux) */
Crochets.sur("journee:rendu", () => {
  const e = etatJournee(),
    mat = $("#nowMat");
  if (!mat) return;
  mat.querySelector(".nowRess")?.remove();
  if (e.type !== "cours") return;
  const creneau = e.sl[e.i];
  if (!creneau) return;
  const jourAffiche = e.jour || maintenant();
  const autres = [
    ...enMemeTemps(jourAffiche, creneau),
    ...(coursDouble() ? autresNiveaux(jourAffiche, creneau.debut, creneau.fin).flatMap(groupe => groupe.sl) : []),
  ].filter(autre => autre !== creneau && autre.ressources?.length);
  /* la fiche de préparation de l'activité en cours est déjà là : son extrait et son bouton (preparer/fiches-preparation.js) */
  const items = [
    ...(creneau.ressources || [])
      .filter(ressource => ressource.type !== "fiche")
      .map(ressource => ({ ressource: ressource, creneau: creneau })),
    ...autres.flatMap(autre =>
      autre.ressources.map(ressource => ({ ressource: ressource, creneau: autre, de: autre }))
    ),
  ];
  if (!items.length) return;
  const zone = el(
    "div",
    { class: "nowRess" },
    html`${items.map(({ ressource: ressource, de: origine }, indice) => {
      const iconeHtml = iconeDeRessourceHtml(ressource);
      const ouvrir = ressource.type === "site" ? "Ouvrir le site dans sa fenêtre" : "Ouvrir dans une fenêtre";
      return html`<button class="btn boutonRessourceMaintenant t-${ressource.type}" data-numero-ressource="${indice}" \
title="${origine ? `${origine.titre} (en même temps) : ` : ""}${ouvrir}">${pastilleDOrigineHtml(origine)}${html.brut(iconeHtml)} ${Visu.libelle(ressource)}</button>`;
    })}`
  );
  zone.querySelectorAll("[data-numero-ressource]").forEach(
    element =>
      (element.onclick = () => {
        const item = items[+element.dataset.numeroRessource];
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
    const creneau = e.sl[e.i];
    if (!creneau || creneau.type === "pause") return null;
    const gestes = [];
    if (!Minuteur.fin)
      gestes.push({ nom: "Minuteur jusqu’à la fin", icone: "minuteur", faire: () => Minuteur.jusquaFin() });
    for (const ressource of (creneau.ressources || []).slice(0, 5))
      gestes.push({
        nom: Visu.libelle(ressource),
        icone:
          { consignes: "notes", site: "globe", seance: "tableau", fiche: "fichePrep" }[ressource.type] || "dossier",
        faire: () => Visu.ouvrir(ressource, creneau),
      });
    if (
      creneau.type === "rituel" &&
      !(creneau.ressources || []).some(ressource => ressource.type === "seance" && ressource.outil === "rituels")
    )
      gestes.push({ nom: "Ouvrir les rituels", icone: "rituel", faire: () => afficherVue("rit") });
    return gestes.length ? { gestes } : null;
  },
});

export { RESS_IC, iconeDeRessourceHtml, Visu };
