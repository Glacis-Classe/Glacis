/* PRÉPARER › PLAN DE CLASSE, les sorties : impression du plan, image PNG, étiquettes de prénoms à imprimer.
   Couche : fonctions (preparer/). Membres ajoutés à Plan (Plan.declarerPartie, preparer/plan-de-classe.js).
   Données : lit le plan courant ; n'écrit rien.
   Accroches : aucune. */

import { toast } from "../coeur/messages.js";
import { esc } from "../coeur/page.js";
import { telechargerFichier } from "../coeur/telechargement.js";
import { dateTexte, maintenant } from "../coeur/temps.js";
import { A4 } from "../documents/fiche-a4.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { Plan } from "./plan-de-classe.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";

/** @typedef {import("./plan-de-classe.js").PlanEntier} PlanEntier */
/** Les membres du plan écrits dans ce fichier (« this » y est le plan entier, avec ses parties).
 *  @typedef {{imprimer: () => void, png: () => void, etiquettes: () => unknown}} MembresDesSorties */

Plan.declarerPartie(
  /** @type {MembresDesSorties & ThisType<PlanEntier>} */ ({
    /* ----- sorties ----- */
    imprimer() {
      const plan = this.courant();
      if (!plan) return;
      A4.imprimer(
        `Plan de classe - ${plan.nom}`,
        [
          A4.page(
            `<div class="ficheA4EnTete"><h1>${esc(plan.nom)}<small>Plan de classe</small></h1>` +
              `<div class="ficheA4PrenomDate">${esc(dateTexte(maintenant()))}</div></div>` +
              `<div class="planImpression">${this.svgHtml(plan)}</div>`,
            "paysage"
          ),
        ],
        {
          orient: "paysage",
          css: `.planImpression{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}.planImpression svg{max-width:100%;max-height:100%;width:100%;height:100%}`,
        }
      );
    },
    /** Exporte le plan en image PNG. */
    png() {
      const plan = this.courant();
      if (!plan) return;
      // une image SVG n'a pas accès aux polices de la page : on y recopie les règles @font-face de Glacis Lecture et Marelle
      const font = [...document.styleSheets]
        .flatMap(feuille => {
          try {
            return [...feuille.cssRules];
          } catch {
            return [];
          }
        })
        .filter(regleCss => regleCss.type === CSSRule.FONT_FACE_RULE && /Glacis Lecture|Marelle/.test(regleCss.cssText))
        .map(regleCss => regleCss.cssText)
        .join("");
      // taille de l'image : le plan agrandi 2,2 fois
      const largeurSvg = plan.salle.largeur + 40,
        hauteurSvg = plan.salle.profondeur + 40,
        k = 2.2,
        texteSvg = this.svgHtml(plan)
          .replace('class="planDessin"', `width="${largeurSvg * k}" height="${hauteurSvg * k}"`)
          .replace("</svg>", `<style>${font}</style></svg>`);
      // le SVG est chargé comme une image, puis recopié sur un canvas pour devenir un PNG
      const image = new Image(),
        adresse = URL.createObjectURL(new Blob([texteSvg], { type: "image/svg+xml" }));
      image.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = largeurSvg * k;
        canvas.height = hauteurSvg * k;
        const contexte = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
        // fond blanc : le dessin du plan est transparent autour de la salle
        contexte.fillStyle = COULEURS_PREPARER.papier;
        contexte.fillRect(0, 0, canvas.width, canvas.height);
        contexte.drawImage(image, 0, 0);
        URL.revokeObjectURL(adresse);
        canvas.toBlob(blob => {
          telechargerFichier(/** @type {Blob} */ (blob), `Plan de classe - ${plan.nom}.png`);
        }, "image/png");
      };
      image.onerror = () => toast("Image impossible à créer.", "warn");
      image.src = adresse;
    },
    /** Prépare les étiquettes de noms à imprimer. */
    etiquettes() {
      const plan = this.courant(),
        listeEleves = eleves();
      if (!listeEleves.length) return toast("Aucun élève dans la classe.", "warn");
      const estCursive = plan?.police === "cursive",
        pages = [];
      for (let k = 0; k < listeEleves.length; k += 8) {
        pages.push(
          A4.page(
            `<div class="planEtiquettesGrille">${listeEleves
              .slice(k, k + 8)
              .map(
                eleve =>
                  `<div class="planEtiquette"><div class="planEtiquetteMoitie"><span>${esc(eleve)}</span></div><div class="planEtiquetteMoitie"><span>${esc(eleve)}</span></div></div>`
              )
              .join("")}</div>`
          )
        );
      }
      A4.imprimer("Étiquettes prénoms", pages, {
        css: `.pageA4{padding:8mm}.planEtiquettesGrille{display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:68mm;gap:0;\
border-top:.3mm dashed ${COULEURS_PREPARER.traitLeger};border-left:.3mm dashed ${COULEURS_PREPARER.traitLeger}}
.planEtiquette{border-right:.3mm dashed ${COULEURS_PREPARER.traitLeger};border-bottom:.3mm dashed ${COULEURS_PREPARER.traitLeger};display:grid;grid-template-rows:1fr 1fr}
.planEtiquetteMoitie{display:flex;align-items:center;justify-content:center;font-family:${estCursive ? "Marelle" : "Glacis Lecture"},sans-serif;font-weight:700;font-size:${estCursive ? 34 : 30}pt}
.planEtiquetteMoitie:first-child{transform:rotate(180deg);border-top:.3mm dashed ${COULEURS_PREPARER.filet}}.planEtiquetteMoitie:last-child{border-top:.4mm dashed ${COULEURS_PREPARER.repere}}`,
      });
    },
  })
);
