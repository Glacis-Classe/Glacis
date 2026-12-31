/* Atelier, images : choisir, coller ou déposer une image sur la page, la réduire et la poser comme élément.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier.js, atelier-couleurs.js,
     coeur/messages.js et coeur/page.js.
   Données : rien ne s'enregistre ici : une image choisie est réduite (1 400 px au plus) et gardée dans la fiche.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; Atelier.brancherDepot écoute le glisser-déposer d'un fichier
     sur la page.
   Pourquoi ainsi : tout ce qui vient d'un fichier ou du presse-papiers (formats, taille, refus) est ici, à part des gestes. */

import { COULEURS_ATELIER } from "./atelier-couleurs.js";
import { Atelier } from "./atelier.js";
import { toast } from "../coeur/messages.js";

const PARTIE_IMAGES_DE_L_ATELIER = {
  /* glisser une tuile de la palette jusqu'à la page (un simple clic insère à la suite) ; un texte ou une consigne reçoit
     aussitôt le curseur, son mot de départ sélectionné : on tape, et rien ne part en raccourcis */
  /** @returns {void} */
  palette(
    /** @type {HTMLElement} */ zone,
    /** @type {string} */ attr,
    /** @type {(bouton: HTMLElement) => [SorteDElement, Record<string, unknown>?]} */ quoi
  ) {
    let ecritureOuverte = false;
    // au doigt, le navigateur envoie « mousedown » après le lever : il rendrait le curseur à la tuile
    zone.addEventListener("mousedown", (/** @type {MouseEvent} */ evenement) => {
      if (ecritureOuverte) evenement.preventDefault();
    });
    zone.addEventListener("pointerdown", (/** @type {PointerEvent} */ evenement) => {
      ecritureOuverte = false;
      const bouton = /** @type {HTMLElement} */ (evenement.target).closest(`[${attr}]`);
      if (!bouton) return;
      const departX = evenement.clientX,
        departY = evenement.clientY;
      let fantome = /** @type {?HTMLDivElement} */ (null);
      /** Suit la souris pendant qu'on tire un élément de la palette. */
      const suivre = (/** @type {PointerEvent} */ souris) => {
        if (!fantome && Math.hypot(souris.clientX - departX, souris.clientY - departY) > 8) {
          fantome = document.createElement("div");
          fantome.className = "atelierFantome";
          fantome.textContent = bouton.title || (bouton.textContent ?? "").trim();
          document.body.append(fantome);
        }
        if (fantome) {
          fantome.style.left = souris.clientX + "px";
          fantome.style.top = souris.clientY + "px";
        }
      };
      /** Pose l'élément tiré de la palette. */
      const fin = (/** @type {PointerEvent} */ souris) => {
        removeEventListener("pointermove", suivre);
        removeEventListener("pointerup", fin);
        removeEventListener("pointercancel", fin);
        const [type, plus] = quoi(bouton);
        /** Pose l'élément, et ouvre l'écriture s'il s'écrit. */
        const poser = (/** @type {?{ x: number, y: number }} */ endroit) => {
          if (type === "image") return Atelier.choisirImage(endroit);
          const pose = Atelier.inserer(type, plus, endroit);
          ecritureOuverte = Atelier.estTexte(pose);
          if (Atelier.estTexte(pose)) Atelier.ecrire(pose);
        };
        if (!fantome) return souris.type === "pointerup" ? poser(null) : 0;
        fantome.remove();
        const endroit = Atelier.pointPage(souris);
        if (souris.type === "pointerup" && endroit) poser(endroit);
      };
      addEventListener("pointermove", suivre);
      addEventListener("pointerup", fin);
      addEventListener("pointercancel", fin);
    });
  },

  /* ---------- images : un fichier choisi, collé ou déposé ; réduit pour rester léger, gardé dans la fiche ---------- */
  choisirImage(/** @type {?PointXY} */ endroit = null) {
    Atelier.ouImage = endroit;
    const champFichier = Atelier.dansAtelier("#atelierFichier");
    champFichier.value = "";
    champFichier.click();
  },

  /** Ajoute une image à la page (réduite si elle est trop grande) ; vrai si elle y est. @returns {Promise<boolean>} */
  ajouterImage(/** @type {File} */ fichier, /** @type {?PointXY} */ endroit = null) {
    return new Promise(resoudre => {
      if (!fichier || !/^image\//.test(fichier.type || "image/")) return resoudre(false);
      const url = URL.createObjectURL(fichier),
        image = new Image();
      image.onload = () => {
        const MAX = 1400,
          k = Math.min(1, MAX / Math.max(image.naturalWidth, image.naturalHeight)),
          w = Math.max(1, Math.round(image.naturalWidth * k)),
          h = Math.max(1, Math.round(image.naturalHeight * k));
        const toile = document.createElement("canvas");
        toile.width = w;
        toile.height = h;
        const contexte = /** @type {CanvasRenderingContext2D} */ (toile.getContext("2d")),
          photo = /jpe?g|heic|heif/i.test(fichier.type || "");
        if (photo) {
          contexte.fillStyle = COULEURS_ATELIER.papier;
          contexte.fillRect(0, 0, w, h);
        }
        contexte.drawImage(image, 0, 0, w, h);
        URL.revokeObjectURL(url);
        const src = toile.toDataURL(photo ? "image/jpeg" : "image/png", 0.88),
          socle = Atelier.socle(),
          larg = Math.min(socle.W / 2, Math.max(16, Atelier.cranT(image.naturalWidth / Atelier.PX)));
        Atelier.inserer("image", { src, ratio: w / h, w: larg, h: larg / (w / h) }, endroit);
        resoudre(true);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        toast("Cette image n'a pas pu être lue.", "warn");
        resoudre(false);
      };
      image.src = url;
    });
  },

  /** Colle l'image du presse-papiers. @returns {Promise<boolean | void>} */
  async collerImage() {
    try {
      for (const item of await navigator.clipboard.read()) {
        const typeImage = item.types.find(typeDuContenu => /^image\//.test(typeDuContenu));
        if (typeImage)
          return Atelier.ajouterImage(new File([await item.getType(typeImage)], "image", { type: typeImage }));
      }
      toast("Le presse-papiers ne contient pas d'image.");
    } catch (e) {
      toast("Collage refusé par le navigateur : utilisez Ctrl ou Cmd + V, ou « Choisir une image… ».", "warn");
    }
  },

  /** Accepte les images déposées sur la scène. */
  brancherDepot() {
    const scene = Atelier.dansAtelier("#atelierSceneZone"),
      aImg = (/** @type {DragEvent} */ evenement) => [...(evenement.dataTransfer?.types || [])].includes("Files");
    scene.addEventListener("dragover", (/** @type {DragEvent} */ evenement) => {
      if (aImg(evenement)) {
        evenement.preventDefault();
        scene.classList.add("depot");
      }
    });
    scene.addEventListener("dragleave", () => scene.classList.remove("depot"));
    scene.addEventListener("drop", async (/** @type {DragEvent} */ evenement) => {
      if (!aImg(evenement)) return;
      evenement.preventDefault();
      evenement.stopPropagation();
      scene.classList.remove("depot");
      let endroit = Atelier.pointPage(evenement);
      for (const fichier of [...(evenement.dataTransfer?.files ?? [])].filter(fichierDepose =>
        /^image\//.test(fichierDepose.type)
      )) {
        await Atelier.ajouterImage(fichier, endroit);
        if (endroit) endroit = { x: endroit.x + 8, y: endroit.y + 8 };
      }
    });
  },
};
Atelier.declarerPartie(PARTIE_IMAGES_DE_L_ATELIER);
/** Les membres des images (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_IMAGES_DE_L_ATELIER} MembresDesImages */
