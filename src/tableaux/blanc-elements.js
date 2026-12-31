/* Tableau blanc, éléments posés : textes, étiquettes, images (et leur banque), sur le tableau blanc et sur le tableau avec
   lignages ; sélection (clic, Maj ou Ctrl, zone), déplacement, taille, retrait. Les bulles d'écriture et les flèches ont
   leurs fichiers (blanc-bulles.js, blanc-fleches.js).
   Couche : fonctions (tableaux/) ; lit une image ou la page d'un PDF par documents/documents.js (Pdf).
   Données : lit et écrit les éléments posés (prefs.tableau.blanc.elements, lignesEl.elements, par Tableau.regler).
   Accroches : aucune.
   Pourquoi ainsi : sorti de actions.js, sans rien changer : rendreElements() est coupé en un élément, son contenu et
     ses boutons ; le geste (prendre, bouger, lâcher) est dans blanc-elements-gestes.js. Membres ajoutés à Tableau par
     declarerPartie. */
import { Dialogue } from "../coeur/dialogues.js";
import { Ecriture } from "../coeur/ecriture-cursive.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { melanger } from "../coeur/hasard.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html, imageIntegree } from "../coeur/page.js";
import { Pdf } from "../documents/documents.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { Tableau } from "./tableaux.js";

/** Un élément posé sur le tableau blanc ou sur le tableau avec lignages, à sa place en fractions du tableau (x, y) :
 *  texte ou étiquette (kind « texte », « etiquette » : texte, police script ou cursive, taille en rem), image (« image » :
 *  src, largeur w en rem, nom de la banque d'images), bulle d'écriture (« bulle » : texte, lignes, largeur en rem, taille ;
 *  blanc-bulles.js) ou flèche (« fleche » : forme, couleur, épaisseur « trait », dx et dy de son départ à sa pointe, en
 *  fractions du tableau, courbure ou place du coude ; blanc-fleches.js).
 *  @typedef {{id: string, kind: string, x: number, y: number, texte?: string, police?: string, taille?: number,
 *    src?: string, w?: number, nom?: string, lignes?: number, largeur?: number, forme?: string, couleur?: string,
 *    trait?: number, dx?: number, dy?: number, courbure?: number, coude?: number}} ElementPose */
/** Un texte ou une étiquette posés, tels que les affiche contenuElement. @typedef {ElementPose & {kind: "texte"|"etiquette",
 *  texte: string, police: string, taille: number}} TextePose */
/** Une image posée, telle que l'affiche contenuElement. @typedef {ElementPose & {kind: "image", src: string, w: number}} ImagePosee */
/** Les éléments posés d'un tableau (prefs.tableau.blanc, prefs.tableau.lignesEl) ; le tableau blanc y range aussi les
 *  réglure de ses bulles, le style de la prochaine flèche et l'encre.
 *  @typedef {{elements: ElementPose[], reglure?: string, styleFleche?: {forme?: string, couleur?: string, trait?: number},
 *    encre?: import("../coeur/encre-traits.js").TraitEncre[]}} ElementsPoses */
/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** Les membres de Tableau écrits dans ce module (décrits un par un plus bas).
 *  @typedef {{cleEls: (etat?: ReglagesDuTableau) => "lignesEl"|"blanc",
 *    regBlanc: (modifier: (elements: ElementPose[]) => void) => void, ajouterTexte: (police: string) => Promise<void>,
 *    ajouterEtiquettes: () => Promise<void>, elementBlanc: (id: string) => ElementPose|undefined,
 *    majSelBlanc: (lay?: HTMLElement|null) => void, retirerSelection: (ids?: string[]) => void,
 *    selectionBlanc: (lay: HTMLElement, fond: HTMLElement) => void, ajouterImage: () => void,
 *    rendreElements: (etat: ReglagesDuTableau, fond: HTMLElement) => void,
 *    rendreElement: (e: ElementPose, lay: HTMLElement, fond: HTMLElement, cle: "lignesEl"|"blanc", multi: boolean,
 *      estSel: (id: string) => boolean) => void,
 *    contenuElement: (element: HTMLElement, e: TextePose|ImagePosee) => void,
 *    brancherBoutonsEl: (element: HTMLElement, e: ElementPose, multi: boolean) => void}} MembresDesElements */

/** Les éléments posés du tableau blanc (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDesElements & ThisType<TableauEntier>} */ ({
    /* ---------- tableau blanc : textes, étiquettes, images ---------- */
    /* les éléments posés : sur le tableau blanc (blanc), ou sur les lignes d'écriture (lignesEl) */
    cleEls(etat = Tableau.prefs()) {
      return etat.type === "lignes" ? "lignesEl" : "blanc";
    },
    /** Modifie la liste des éléments de l'écran blanc (fonction donnée), puis enregistre et redessine. */
    regBlanc(modifier) {
      const k = this.cleEls();
      this.regler(x => {
        x[k] = { elements: [], ...(x[k] || {}) };
        modifier(x[k].elements);
      });
      this.fond(this.prefs());
      this.outils();
    },
    /** Demande un texte et le pose sur le tableau (avec la police choisie). */
    async ajouterTexte(police) {
      const saisie = await Dialogue.saisir({
        titre: police === "cursive" ? "Texte en cursive" : "Texte",
        multi: true,
        ok: "Ajouter",
        placeholder: police === "cursive" ? "Ex. : le chat dort." : "Ex. : Aujourd'hui, nous allons…",
        aide: "Il apparaît au centre du tableau : faites-le glisser où vous voulez. Double-clic pour le modifier.",
      });
      if (!saisie?.trim()) return;
      this.regBlanc(objets =>
        objets.push({
          id: "e" + Date.now().toString(36),
          kind: "texte",
          police,
          texte: saisie.trim(),
          taille: police === "cursive" ? 4.5 : 3.2,
          x: 0.3,
          y: 0.3,
        })
      );
    },
    /** Demande des mots et pose une étiquette par mot. */
    async ajouterEtiquettes() {
      const choix = await Dialogue.ouvrir(
        `<h3>Étiquettes</h3><p class="small">Séparez les mots par des virgules ou des espaces.</p>` +
          `<input id="etiquetteTexte" placeholder="le, chat, dort"><label>Écriture <select id="etiquettePolice">` +
          `<option value="script">Script</option><option value="cursive">Cursive</option></select></label>` +
          `<div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button>` +
          `<button class="btn actionPrincipale" data-ok>Créer</button></div>`,
        (
          /** @type {HTMLElement} */ element,
          /** @type {(choix: {texte: string, police: string}|null) => void} */ fermer
        ) => {
          elementExige("[data-annuler]", element).onclick = () => fermer(null);
          elementExige("[data-ok]", element).onclick = () =>
            fermer({
              texte: /** @type {HTMLInputElement} */ ($("#etiquetteTexte", element)).value,
              police: /** @type {HTMLSelectElement} */ ($("#etiquettePolice", element)).value,
            });
          elementExige("#etiquetteTexte", element).focus();
        }
      );
      const texte = /** @type {string|undefined} */ (choix?.texte);
      if (!texte?.trim()) return;
      const mots = melanger(
        (texte.includes(",") ? texte.split(",") : texte.split(/\s+/)).map(morceau => morceau.trim()).filter(Boolean)
      );
      this.regBlanc(objets =>
        mots.forEach((mot, i) =>
          objets.push({
            id: "e" + Date.now().toString(36) + i,
            kind: "etiquette",
            texte: mot,
            police: choix.police,
            taille: 2.6,
            x: 0.04 + (i % 8) * 0.115,
            y: 0.62 + Math.floor(i / 8) * 0.13,
          })
        )
      );
    },
    elementBlanc(id) {
      return (this.prefs()[this.cleEls()]?.elements || []).find(element => element.id === id);
    },
    /* ---------- sélection du tableau blanc, sans outil (comme la Numération et la Géométrie) ----------
     Un clic court sur un objet le sélectionne (Maj ou Ctrl : l'ajoute ou le retire) ; maintenir le clic dans un espace vide
     trace un cadre de sélection ; maintenir le clic sur un objet (ou la barre d'une bulle) le déplace avec toute la sélection ;
     Suppr ou ← efface retire la sélection, sans message (↶ ou Ctrl+Z la remet) ; Échap la vide. */
    majSelBlanc(lay = $("#surfaceDuTableau .tableauElementsPoses")) {
      if (!lay) return;
      /** @type {NodeListOf<HTMLElement>} */ (lay.querySelectorAll(".tableauBlancElement")).forEach(element => {
        const selectionne = this.blancSel.has(/** @type {string} */ (element.dataset.element));
        if (element.classList.contains("elementChoisi") === selectionne) return;
        element.classList.toggle("elementChoisi", selectionne);
        if (element.classList.contains("fleche"))
          this.rendreFleche(
            element,
            this.elementBlanc(/** @type {string} */ (element.dataset.element)) || {},
            /** @type {HTMLElement} */ ($("#surfaceDuTableau")),
            selectionne
          );
      });
      lay.classList.toggle("plusieurs", this.blancSel.size > 1);
      if (Tableau.prefs().type === "blanc") this.outils();
    },
    /** Retire du tableau les éléments sélectionnés. */
    retirerSelection(ids = [...Tableau.blancSel]) {
      const aRetirer = new Set(ids);
      if (!(this.prefs()[this.cleEls()]?.elements || []).some(element => aRetirer.has(element.id))) return;
      aRetirer.forEach(id => this.blancSel.delete(id));
      this.regBlanc(objets => {
        for (let i = objets.length - 1; i >= 0; i--) if (aRetirer.has(objets[i].id)) objets.splice(i, 1);
      });
    },
    /** Sélectionne des éléments en traçant un cadre à la souris. */
    selectionBlanc(lay, fond) {
      lay.addEventListener(
        "pointerdown",
        evenement => {
          if (evenement.button > 0) return;
          if (this.outilBlanc === "fleche") return this.tracerFleche(evenement, lay, fond);
          if (evenement.target !== lay) return;
          evenement.preventDefault();
          document.activeElement?.closest(".tableauBulleCorps") &&
            /** @type {HTMLElement} */ (document.activeElement).blur();
          lay.setPointerCapture(evenement.pointerId);
          const rect = fond.getBoundingClientRect(),
            x = evenement.clientX,
            y = evenement.clientY,
            cadre = el("div", { class: "tableauBlancCadre" });
          lay.append(cadre);
          if (!(evenement.shiftKey || evenement.ctrlKey || evenement.metaKey)) {
            this.blancSel.clear();
            this.majSelBlanc(lay);
          }
          lay.onpointermove = e =>
            Object.assign(cadre.style, {
              left: Math.min(x, e.clientX) - rect.left + "px",
              top: Math.min(y, e.clientY) - rect.top + "px",
              width: Math.abs(e.clientX - x) + "px",
              height: Math.abs(e.clientY - y) + "px",
            });
          /** Termine le cadre : sélectionne les éléments dont le centre est dedans. @param {PointerEvent} e */
          const fin = e => {
            lay.onpointermove = lay.onpointerup = lay.onpointercancel = null;
            const rectCadre = cadre.getBoundingClientRect();
            cadre.remove();
            if (e.type === "pointercancel" || (rectCadre.width < 4 && rectCadre.height < 4)) return;
            /** @type {NodeListOf<HTMLElement>} */ (lay.querySelectorAll(".tableauBlancElement")).forEach(element => {
              const rectEl = (element.querySelector(".tableauFleche") || element).getBoundingClientRect(),
                centreX = (rectEl.left + rectEl.right) / 2,
                centreY = (rectEl.top + rectEl.bottom) / 2;
              if (
                centreX >= rectCadre.left &&
                centreX <= rectCadre.right &&
                centreY >= rectCadre.top &&
                centreY <= rectCadre.bottom
              )
                this.blancSel.add(/** @type {string} */ (element.dataset.element));
            });
            this.majSelBlanc(lay);
          };
          lay.onpointerup = fin;
          lay.onpointercancel = fin;
        },
        true
      );
    },
    /* une image, ou une page de PDF rendue en image */
    ajouterImage() {
      if (EnLigne.reservee("fichier")) return; // ce champ, hors de la page, échappe au garde-fou commun
      const champ = el("input", { type: "file", accept: "image/*,application/pdf,.pdf" });
      champ.onchange = async () => {
        const fichier = /** @type {FileList} */ (champ.files)[0];
        if (!fichier) return;
        // l'image (ou la page du PDF) est redessinée sur un canvas de 1400 px de côté au plus
        let contenu;
        try {
          // un PDF : on choisit sa page s'il en a plusieurs, puis elle est dessinée sur un fond blanc
          if (/\.pdf$/i.test(fichier.name) || fichier.type === "application/pdf") {
            const doc = await Pdf.ouvrir(await fichier.arrayBuffer());
            let n = 1;
            if (doc.numPages > 1) {
              const saisie = await Dialogue.saisir({
                titre: "Quelle page du PDF ?",
                aide: `Ce PDF a ${doc.numPages} pages : la page choisie est posée comme une image.`,
                valeur: "1",
                ok: "Ajouter",
              });
              if (saisie == null) return;
              n = Math.min(doc.numPages, Math.max(1, parseInt(saisie) || 1));
            }
            const page = await doc.getPage(n),
              vueEchelle1 = page.getViewport({ scale: 1 }),
              vueGrande = page.getViewport({
                scale: Math.min(3, 1400 / Math.max(vueEchelle1.width, vueEchelle1.height)),
              });
            contenu = document.createElement("canvas");
            contenu.width = Math.round(vueGrande.width);
            contenu.height = Math.round(vueGrande.height);
            const contexte = /** @type {CanvasRenderingContext2D} */ (contenu.getContext("2d"));
            contexte.fillStyle = COULEURS_TABLEAUX.blanc;
            contexte.fillRect(0, 0, contenu.width, contenu.height);
            await page.render({ canvasContext: contexte, viewport: vueGrande }).promise;
          } else {
            // une image : réduite si elle dépasse 1400 px, jamais agrandie
            const image = new Image();
            image.src = URL.createObjectURL(fichier);
            await image.decode();
            const k = Math.min(1, 1400 / Math.max(image.naturalWidth, image.naturalHeight));
            contenu = document.createElement("canvas");
            contenu.width = Math.round(image.naturalWidth * k);
            contenu.height = Math.round(image.naturalHeight * k);
            /** @type {CanvasRenderingContext2D} */ (contenu.getContext("2d")).drawImage(
              image,
              0,
              0,
              contenu.width,
              contenu.height
            );
            URL.revokeObjectURL(image.src);
          }
        } catch (err) {
          // une erreur du lecteur PDF ou du décodage de l'image
          return toast(`Fichier non lu (${/** @type {Error} */ (err).message}).`, "warn");
        }
        // image enregistrée en JPEG avec le tableau ; sa largeur vaut 45 % du tableau (entre 6 et 30 rem)
        const src = contenu.toDataURL("image/jpeg", 0.82),
          fond = $("#surfaceDuTableau"),
          rem = parseFloat(getComputedStyle(document.documentElement).fontSize),
          w = Math.max(6, Math.min(30, ((fond?.clientWidth || 1200) * 0.45) / rem));
        // chaque nouvelle image est décalée selon le nombre d'images déjà posées (6 places en cycle), pour ne pas cacher la précédente
        this.regBlanc(objets => {
          const k = objets.filter(objet => objet.kind === "image").length % 6;
          objets.push({
            id: "e" + Date.now().toString(36),
            kind: "image",
            src,
            w: +w.toFixed(1),
            x: 0.3 + k * 0.04,
            y: 0.15 + k * 0.06,
          });
        });
      };
      champ.click();
    },
    /* les objets posés : textes, étiquettes, images, bulles, flèches (Tableau blanc), images (Tableau avec lignages) */
    rendreElements(etat, fond) {
      const multi = etat.type === "blanc",
        cle = this.cleEls(etat),
        lay = el("div", {
          class:
            "tableauElementsPoses" +
            (multi ? " tbBlancSel" : "") +
            (multi && this.outilBlanc === "fleche" ? " outilFleche" : ""),
        });
      fond.append(lay);
      const ids = new Set((etat[cle]?.elements || []).map(element => element.id));
      for (const id of this.blancSel) if (!multi || !ids.has(id)) this.blancSel.delete(id);
      const estSel = (/** @type {string} */ id) => (multi ? this.blancSel.has(id) : this.elementChoisi === id);
      lay.classList.toggle("plusieurs", this.blancSel.size > 1);
      for (const element of etat[cle]?.elements || []) this.rendreElement(element, lay, fond, cle, multi, estSel);
      if (multi) this.selectionBlanc(lay, fond);
    },
    /* un élément posé : texte, étiquette, image, bulle d'écriture ou flèche, avec ses boutons et ses gestes */
    rendreElement(e, lay, fond, cle, multi, estSel) {
      const element = el("div", { class: `tableauBlancElement ${e.kind}${estSel(e.id) ? " elementChoisi" : ""}` });
      element.dataset.element = e.id;
      element.style.left = e.x * 100 + "%";
      element.style.top = e.y * 100 + "%";
      lay.append(element);
      if (e.kind === "bulle") this.rendreBulle(element, e, fond);
      else if (e.kind === "fleche") {
        element.append(
          el(
            "span",
            { class: "tableauElementBoutons" },
            html`<button data-action-element="x" title="Retirer la flèche (Suppr)">${svg("fermer")}</button>`
          )
        );
        this.rendreFleche(element, e, fond, estSel(e.id));
        this.brancherFleche(element, e, fond);
      } else this.contenuElement(element, /** @type {TextePose|ImagePosee} */ (e)); // ni bulle ni flèche
      if (e.kind !== "bulle" && e.kind !== "fleche")
        element.append(
          el(
            "span",
            { class: "tableauElementBoutons" },
            html`${e.kind === "etiquette" ? html`<button data-action-element="police" title="Changer script / cursive">Aa</button>` : ""}<button data-action-element="moins"
              title="Plus petit">${svg("moins")}</button><button data-action-element="plus" title="Plus grand">${svg("ajouter")}</button><button data-action-element="x"
              title="Retirer (Suppr)">${svg("fermer")}</button>`
          )
        );
      this.brancherEl(
        element,
        e,
        lay,
        fond,
        cle,
        multi,
        e.kind === "bulle" ? /** @type {HTMLElement} */ ($(".tableauBulleTete", element)) : element
      );
      this.brancherBoutonsEl(element, e, multi);
    },
    /* le contenu d'une image ou d'un texte (en cursive : majuscules bâtons au CP, dessinées en SVG) */
    contenuElement(element, e) {
      if (e.kind === "image") {
        const image = el("img", { draggable: "false", alt: e.nom || "", src: imageIntegree(e.src) });
        image.style.width = (+e.w > 0 ? +e.w : 20) + "rem";
        element.replaceChildren(image);
      } else {
        element.style.fontSize = e.taille + "rem";
        if (e.police === "cursive") {
          element.style.fontFamily = "Marelle";
          element.classList.add("elementAvecCurseur");
        }
        if (e.police === "cursive" && Ecriture.baton() && [...e.texte].some(caractere => Ecriture.glyphe(caractere))) {
          const rem = parseFloat(getComputedStyle(document.documentElement).fontSize),
            blocHtml = Ecriture.bloc(e.texte, e.taille * rem, e.kind === "texte");
          element.innerHTML = html`${html.brut(blocHtml)}`;
          element.title = e.texte;
        } else element.textContent = e.texte;
      }
    },
    /* double-clic : modifier le texte ; boutons − + × (et Aa des étiquettes) */
    brancherBoutonsEl(element, e, multi) {
      element.addEventListener("dblclick", async evenement => {
        if (
          ["image", "fleche", "bulle"].includes(e.kind) ||
          /** @type {HTMLElement} */ (evenement.target).closest("button")
        )
          return;
        const saisie = await Dialogue.saisir({
          titre: "Modifier",
          multi: e.kind === "texte",
          valeur: e.texte,
          ok: "Enregistrer",
        });
        if (saisie == null) return;
        this.regBlanc(objets => {
          const trouve = objets.find(objet => objet.id === e.id);
          if (trouve) trouve.texte = saisie.trim() || trouve.texte;
        });
      });
      element.querySelectorAll("[data-action-element]").forEach(bouton => {
        bouton.onpointerdown = evenement => evenement.stopPropagation();
        bouton.onclick = evenement => {
          evenement.stopPropagation();
          const action = bouton.dataset.actionElement;
          if (action === "x")
            return multi
              ? this.retirerSelection([e.id])
              : this.regBlanc(objets => {
                  const i = objets.findIndex(objet => objet.id === e.id);
                  if (i >= 0) objets.splice(i, 1);
                });
          this.regBlanc(objets => {
            // ces boutons ne sont posés que sur les textes, les étiquettes et les images
            const trouve = /** @type {TextePose|ImagePosee|undefined} */ (objets.find(objet => objet.id === e.id));
            if (!trouve) return;
            if (action === "police") trouve.police = trouve.police === "cursive" ? "script" : "cursive";
            else if (trouve.kind === "image") trouve.w = Math.max(6, trouve.w * (action === "plus" ? 1.2 : 0.83));
            else trouve.taille = Math.max(1, +(trouve.taille * (action === "plus" ? 1.2 : 0.83)).toFixed(2));
          });
        };
      });
    },
  })
);
