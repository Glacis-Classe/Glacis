/* Tableaux, séances : remettre un tableau enregistré (séance, .tableau.json d'Explorer ou des Documents) une fois
   accepté par Tableau.refusFichier : réglages, cases écrites, cases allumées de la bande, dessin ; l'état des cases pour
   l'enregistrer (pages-enregistrees.js).
   Couche : fonctions (tableaux/).
   Données : lit une séance enregistrée ; ses réglages sont écrits par Tableau.reglerSeance (tableaux.js, propriétaire de
     prefs.tableau).
   Accroches : aucune ; ses membres sont ajoutés à Tableau (Tableau.declarerPartie).
   Pourquoi ainsi : sorti de tableaux.js pour tenir son plafond de taille (docs/REGLES_DU_CODE.md § 2), sans rien
     changer ; le contrôle du fichier vit dans fichier-de-tableau.js, appelé par Tableau.refusFichier. Typé en mode strict dès sa
     naissance. */
import { ConversionNoms } from "../coeur/conversion-noms.js";
import { toast } from "../coeur/messages.js";
import { afficherVue } from "../coeur/vues.js";
import { Manip } from "./manipulation.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** Un fichier de tableau accepté (tableaux.js). @typedef {import("./tableaux.js").FichierDeTableau} FichierDeTableau */
/** ↶ ↷ des tableaux, tels que ce module les emploie. @typedef {import("./tableaux.js").HistoriqueDesTableaux} HistoriqueDesTableaux */
/** Les membres de Tableau écrits dans ce module (décrits un par un plus bas).
 *  @typedef {{etatCases: () => string[], restaurer: (fichier: unknown) => false|undefined}} MembresDesSeances */
/** Les séances de tableau rouvertes (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDesSeances & ThisType<TableauEntier>} */ ({
    etatCases() {
      return [
        .../** @type {NodeListOf<HTMLInputElement>} */ (
          document.querySelectorAll("#surfaceDuTableau input.celluleNombre")
        ),
      ].map(i => i.value);
    },
    /** Remet un tableau enregistré (écrans, réglages, dessins). */
    restaurer(fichier) {
      /* une séance écrite avec les anciens noms courts est relue avec les noms entiers (coeur/noms-des-formats.js) */
      const data = /** @type {FichierDeTableau} */ (ConversionNoms.convertir("fichier:seance-tableau", fichier).valeur);
      const refus = this.refusFichier(data);
      if (refus) {
        toast(
          `Ce tableau n'a pas été ouvert : ${refus}. Le fichier a peut-être été modifié en dehors de Glacis.`,
          "warn",
          9000
        );
        return false;
      }
      this.reglerSeance(data);
      Manip.oublierLeDecoupage();
      /* la séance ouverte s'annule par ↶ comme un geste : son dessin et ses réglages remplacent ceux d'avant */
      const calque = this.calques[data.type];
      if (calque) {
        /** @type {HistoriqueDesTableaux} */ (this.historique).avantTrait(data.type);
        /** @type {CanvasRenderingContext2D} */ (calque.getContext("2d")).clearRect(0, 0, calque.width, calque.height);
        /** @type {HistoriqueDesTableaux} */ (this.historique).marquerDessin(data.type);
      }
      afficherVue("tab");
      requestAnimationFrame(() => {
        /** @type {HistoriqueDesTableaux} */ (this.historique).signaler(data.type);
        const cases = /** @type {NodeListOf<HTMLInputElement>} */ (
          document.querySelectorAll("#surfaceDuTableau input.celluleNombre")
        );
        (data.cases || []).forEach((valeur, i) => {
          // un nombre (fichier d'une version plus ancienne) s'écrit en texte dans la case
          if (cases[i]) cases[i].value = /** @type {string} */ (valeur);
        });
        const boutons = document.querySelectorAll("#surfaceDuTableau .bandeNumeriqueCase");
        (data.bande || []).forEach(i => boutons[i]?.classList.add("on"));
        if (data.dessin) {
          const image = new Image();
          image.onload = () => {
            const calque = this.calques[data.type];
            if (calque)
              /** @type {CanvasRenderingContext2D} */ (calque.getContext("2d")).drawImage(
                image,
                0,
                0,
                calque.width,
                calque.height
              );
          };
          image.src = /** @type {string} */ (data.dessin);
        }
      });
    },
  })
);
