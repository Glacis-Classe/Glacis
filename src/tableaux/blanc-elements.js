/* Tableau blanc, éléments posés : textes, étiquettes, images (et leur banque), sur le tableau blanc et sur le tableau avec
   lignages ; sélection (clic, Maj ou Ctrl, zone), déplacement, taille, retrait. Les bulles d'écriture et les flèches ont
   leurs fichiers (blanc-bulles.js, blanc-fleches.js).
   Couche : fonctions (tableaux/) ; lit une image ou la page d'un PDF par documents/documents.js (Pdf).
   Données : lit et écrit les éléments posés (prefs.tableau.blanc.elements, lignesEl.elements, par Tableau.regler).
   Accroches : aucune.
   Pourquoi ainsi : sorti de actions.js, sans rien changer : rendreElements() et brancherEl()
     sont coupés en un élément, son contenu, ses boutons, et le geste (prendre, bouger, lâcher). Membres ajoutés à
     Tableau par declarerPartie. */
import { Dialogue } from "../coeur/dialogues.js";
import { Ecriture } from "../coeur/ecriture-cursive.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html, imageIntegree } from "../coeur/page.js";
import { Pdf } from "../documents/documents.js";
import { Tableau } from "./tableaux.js";

/** Les éléments posés du tableau blanc (membres de Tableau). */
Tableau.declarerPartie({
  /* ---------- tableau blanc : textes, étiquettes, images ---------- */
  /* les éléments posés : sur le tableau blanc (blanc), ou sur les lignes d'écriture (lignesEl) */
  cleEls(etat = this.prefs()) {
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
        `<input id="etiTexte" placeholder="le, chat, dort"><label>Écriture <select id="etiPolice">` +
        `<option value="script">Script</option><option value="cursive">Cursive</option></select></label>` +
        `<div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button>` +
        `<button class="btn actionPrincipale" data-ok>Créer</button></div>`,
      (element, fermer) => {
        $("[data-annuler]", element).onclick = () => fermer(null);
        $("[data-ok]", element).onclick = () =>
          fermer({ texte: $("#etiTexte", element).value, police: $("#etiPolice", element).value });
        $("#etiTexte", element).focus();
      }
    );
    const texte = choix?.texte;
    if (!texte?.trim()) return;
    const mots = (texte.includes(",") ? texte.split(",") : texte.split(/\s+/))
      .map(morceau => morceau.trim())
      .filter(Boolean)
      .sort(() => Math.random() - 0.5);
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
  majSelBlanc(lay = $("#tbFond .tbEls")) {
    if (!lay) return;
    lay.querySelectorAll(".tableauBlancElement").forEach(element => {
      const selectionne = this.blancSel.has(element.dataset.element);
      if (element.classList.contains("elementChoisi") === selectionne) return;
      element.classList.toggle("elementChoisi", selectionne);
      if (element.classList.contains("fleche"))
        this.rendreFleche(element, this.elementBlanc(element.dataset.element) || {}, $("#tbFond"), selectionne);
    });
    lay.classList.toggle("plusieurs", this.blancSel.size > 1);
    if (Tableau.prefs().type === "blanc") this.outils();
  },
  /** Retire du tableau les éléments sélectionnés. */
  retirerSelection(ids = [...this.blancSel]) {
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
        document.activeElement?.closest(".tbBulleCorps") && /** @type {HTMLElement} */ (document.activeElement).blur();
        lay.setPointerCapture(evenement.pointerId);
        const rect = fond.getBoundingClientRect(),
          x = evenement.clientX,
          y = evenement.clientY,
          cadre = el("div", { class: "tbBlancCadre" });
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
        /** Termine le cadre : sélectionne les éléments dont le centre est dedans. */
        const fin = e => {
          lay.onpointermove = lay.onpointerup = lay.onpointercancel = null;
          const rectCadre = cadre.getBoundingClientRect();
          cadre.remove();
          if (e.type === "pointercancel" || (rectCadre.width < 4 && rectCadre.height < 4)) return;
          lay.querySelectorAll(".tableauBlancElement").forEach(element => {
            const rectEl = (element.querySelector(".tbFleche") || element).getBoundingClientRect(),
              centreX = (rectEl.left + rectEl.right) / 2,
              centreY = (rectEl.top + rectEl.bottom) / 2;
            if (
              centreX >= rectCadre.left &&
              centreX <= rectCadre.right &&
              centreY >= rectCadre.top &&
              centreY <= rectCadre.bottom
            )
              this.blancSel.add(element.dataset.element);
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
      const fichier = champ.files[0];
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
          const contexte = contenu.getContext("2d");
          contexte.fillStyle = "#fff";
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
          contenu.getContext("2d").drawImage(image, 0, 0, contenu.width, contenu.height);
          URL.revokeObjectURL(image.src);
        }
      } catch (err) {
        return toast(`Fichier non lu (${esc(err.message)}).`, "warn");
      }
      // image enregistrée en JPEG avec le tableau ; sa largeur vaut 45 % du tableau (entre 6 et 30 rem)
      const src = contenu.toDataURL("image/jpeg", 0.82),
        fond = $("#tbFond"),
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
        class: "tbEls" + (multi ? " tbBlancSel" : "") + (multi && this.outilBlanc === "fleche" ? " outilFleche" : ""),
      });
    fond.append(lay);
    const ids = new Set((etat[cle]?.elements || []).map(element => element.id));
    for (const id of this.blancSel) if (!multi || !ids.has(id)) this.blancSel.delete(id);
    const estSel = id => (multi ? this.blancSel.has(id) : this.elementChoisi === id);
    lay.classList.toggle("plusieurs", this.blancSel.size > 1);
    for (const e of etat[cle]?.elements || []) this.rendreElement(e, lay, fond, cle, multi, estSel);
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
        el("span", { class: "tbElB" }, `<button data-a="x" title="Retirer la flèche (Suppr)">${svg("fermer")}</button>`)
      );
      this.rendreFleche(element, e, fond, estSel(e.id));
      this.brancherFleche(element, e, fond);
    } else this.contenuElement(element, e);
    if (e.kind !== "bulle" && e.kind !== "fleche")
      element.append(
        el(
          "span",
          { class: "tbElB" },
          `${e.kind === "etiquette" ? '<button data-a="police" title="Changer script / cursive">Aa</button>' : ""}<button data-a="moins" title="Plus petit">${svg("moins")}</button>` +
            `<button data-a="plus" title="Plus grand">${svg("ajouter")}</button>` +
            `<button data-a="x" title="Retirer (Suppr)">${svg("fermer")}</button>`
        )
      );
    this.brancherEl(element, e, lay, fond, cle, multi, e.kind === "bulle" ? $(".tbBulleTete", element) : element);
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
        element.innerHTML = html.brut(blocHtml);
        element.title = e.texte;
      } else element.textContent = e.texte;
    }
  },
  /* double-clic : modifier le texte ; boutons − + × (et Aa des étiquettes) */
  brancherBoutonsEl(element, e, multi) {
    element.addEventListener("dblclick", async evenement => {
      if (["image", "fleche", "bulle"].includes(e.kind) || evenement.target.closest("button")) return;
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
    element.querySelectorAll("[data-a]").forEach(bouton => {
      bouton.onpointerdown = evenement => evenement.stopPropagation();
      bouton.onclick = evenement => {
        evenement.stopPropagation();
        const action = bouton.dataset.a;
        if (action === "x")
          return multi
            ? this.retirerSelection([e.id])
            : this.regBlanc(objets => {
                const i = objets.findIndex(objet => objet.id === e.id);
                if (i >= 0) objets.splice(i, 1);
              });
        this.regBlanc(objets => {
          const trouve = objets.find(objet => objet.id === e.id);
          if (!trouve) return;
          if (action === "police") trouve.police = trouve.police === "cursive" ? "script" : "cursive";
          else if (trouve.kind === "image") trouve.w = Math.max(6, trouve.w * (action === "plus" ? 1.2 : 0.83));
          else trouve.taille = Math.max(1, +(trouve.taille * (action === "plus" ? 1.2 : 0.83)).toFixed(2));
        });
      };
    });
  },
  /* prendre un objet : clic court = le sélectionner ; clic maintenu = le déplacer, avec toute la sélection (Tableau blanc) ;
     sur le tableau avec lignages, un clic sélectionne ou désélectionne l'image (boutons − + ×) */
  brancherEl(element, e, lay, fond, cle, multi, prise) {
    /* le geste en cours sur cet élément */
    const geste = { dep: null };
    const fin = evenement => this.lacherEl(evenement, element, e, lay, cle, multi, geste);
    prise.addEventListener("pointerdown", evenement =>
      this.prendreEl(evenement, element, e, lay, fond, multi, prise, geste)
    );
    prise.addEventListener("pointermove", evenement => this.bougerEl(evenement, geste));
    prise.addEventListener("pointerup", fin);
    prise.addEventListener("pointercancel", fin);
  },
  /** Commence le déplacement (ou la sélection) d'un élément au clic. */
  prendreEl(evenement, element, e, lay, fond, multi, prise, geste) {
    if (
      evenement.button > 0 ||
      (multi && this.outilBlanc) ||
      evenement.target.closest(
        "input,[data-a],[data-bout],[data-ajuste],[data-bulle-action],.tbBulleTaille,.tbBulleCorps"
      )
    )
      return;
    evenement.preventDefault();
    evenement.stopPropagation();
    prise.setPointerCapture(evenement.pointerId);
    const rect = fond.getBoundingClientRect(),
      etaitSel = multi ? this.blancSel.has(e.id) : this.elementChoisi === e.id,
      ajout = multi && (evenement.shiftKey || evenement.ctrlKey || evenement.metaKey);
    if (multi && !etaitSel) {
      if (!ajout) this.blancSel.clear();
      this.blancSel.add(e.id);
      this.majSelBlanc(lay);
    }
    const groupe = multi ? [...lay.querySelectorAll(".tableauBlancElement.elementChoisi")] : [element];
    geste.dep = {
      x: evenement.clientX,
      y: evenement.clientY,
      w: rect.width,
      h: rect.height,
      bouge: false,
      etaitSel,
      ajout,
      els: groupe.map(bloc => ({ element: bloc, x: bloc.offsetLeft, y: bloc.offsetTop })),
    };
  },
  /** Déplace les éléments pris pendant que la souris bouge. */
  bougerEl(evenement, geste) {
    if (!geste.dep) return;
    const dx = evenement.clientX - geste.dep.x,
      dy = evenement.clientY - geste.dep.y;
    if (Math.hypot(dx, dy) > 3) geste.dep.bouge = true;
    if (!geste.dep.bouge) return;
    for (const bloc of geste.dep.els) {
      bloc.element.style.left = bloc.x + dx + "px";
      bloc.element.style.top = bloc.y + dy + "px";
    }
  },
  /* relâcher : les éléments déplacés gardent leur place (sans sortir du tableau) ; un clic court sélectionne */
  lacherEl(evenement, element, e, lay, cle, multi, geste) {
    if (!geste.dep) return;
    const suivi = geste.dep;
    geste.dep = null;
    // geste interrompu par le navigateur : les éléments reviennent à leur place de départ
    if (evenement.type === "pointercancel") {
      for (const bloc of suivi.els) {
        bloc.element.style.left = bloc.x + "px";
        bloc.element.style.top = bloc.y + "px";
      }
      return;
    }
    // vrai déplacement : les positions sont enregistrées en fractions de la zone, donc indépendantes de la taille de l'écran
    if (suivi.bouge) {
      const dx = (evenement.clientX - suivi.x) / suivi.w,
        dy = (evenement.clientY - suivi.y) / suivi.h,
        deplaces = suivi.els.map(bloc => ({
          id: bloc.element.dataset.element,
          x: bloc.x / suivi.w,
          y: bloc.y / suivi.h,
        }));
      // le groupe garde ses écarts : le déplacement est borné pour qu'aucun élément ne sorte de la zone
      const minX = Math.max(...deplaces.map(deplace => -0.05 - deplace.x)),
        maxX = Math.min(...deplaces.map(deplace => 0.97 - deplace.x)),
        minY = Math.max(...deplaces.map(deplace => -0.05 - deplace.y)),
        maxY = Math.min(...deplaces.map(deplace => 0.95 - deplace.y));
      this.regler(etat => {
        for (const deplace of deplaces) {
          const cible = etat[cle].elements.find(element => element.id === deplace.id);
          if (cible) {
            cible.x = +(deplace.x + Math.max(minX, Math.min(maxX, dx))).toFixed(4);
            cible.y = +(deplace.y + Math.max(minY, Math.min(maxY, dy))).toFixed(4);
          }
        }
      });
      this.fond(this.prefs());
      return;
    }
    // simple clic, sans déplacement : il change la sélection (un seul élément, ou un groupe quand multi est vrai)
    if (multi) {
      if (suivi.ajout && suivi.etaitSel) this.blancSel.delete(e.id);
      else if (suivi.etaitSel && !suivi.ajout) {
        this.blancSel.clear();
        this.blancSel.add(e.id);
      }
      this.majSelBlanc(lay);
    } else {
      this.elementChoisi = this.elementChoisi === e.id ? null : e.id;
      lay
        .querySelectorAll(".tableauBlancElement")
        .forEach(element => element.classList.toggle("elementChoisi", element.dataset.element === this.elementChoisi));
    }
  },
});
