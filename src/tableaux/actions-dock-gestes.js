/* Tableaux, gestes du dock : la palette de dessin (main, stylo, gomme, couleurs, épaisseurs), les trois outils communs
   (pointeur, cache, dessin), et le geste de chaque bouton d'action du haut et de chaque outil propre au tableau.
   Couche : fonctions (tableaux/).
   Données : lit et écrit les réglages du tableau (prefs.tableau, par Tableau.regler : nombre caché).
   Accroches : aucune ; ses membres sont ajoutés à Tableau (Tableau.declarerPartie).
   Pourquoi ainsi : sorti de actions.js pour tenir son plafond de taille (docs/REGLES_DU_CODE.md § 2), sans rien
     changer. Typé en mode strict dès sa naissance. */
import { Crochets } from "../coeur/crochets.js";
import { toast } from "../coeur/messages.js";
import { $ } from "../coeur/page.js";
import { BanqueImages } from "./banque-images.js";
import { Manip } from "./manipulation.js";
import { OutilsLignes } from "./outils-lignes.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** @typedef {import("./actions.js").ActionDuTableau} ActionDuTableau */
/** @typedef {import("./actions.js").OutilDuDock} OutilDuDock */
/** @typedef {import("./actions.js").OutilsDuDock} OutilsDuDock */
/** Les membres de Tableau écrits dans ce module (décrits un par un plus bas).
 *  @typedef {{dockBrancherDessin: (conteneur: HTMLElement) => void,
 *    dockBrancherActions: (acts: ActionDuTableau[], propres: OutilDuDock[]|null, enPlus: OutilDuDock[]) => void}} MembresDesGestesDuDock */
/** Les gestes du dock et de la barre d'actions (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDesGestesDuDock & ThisType<TableauEntier>} */ ({
    /* la palette de dessin (main, stylo, gomme, couleurs, épaisseurs) et les trois outils communs */
    dockBrancherDessin(conteneur) {
      /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-outil-dessin]")).forEach(
        bouton =>
          (bouton.onclick = () => {
            this.outil = /** @type {string} */ (bouton.dataset.outilDessin);
            this.outils();
            this.majCurseur();
          })
      );
      /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-couleur-choix]")).forEach(
        bouton =>
          (bouton.onclick = () => {
            this.couleur = /** @type {string} */ (bouton.dataset.couleurChoix);
            if (this.outil !== "stylo") this.outil = "stylo";
            this.outils();
            this.majCurseur();
          })
      );
      /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-epaisseur-trait]")).forEach(
        bouton =>
          (bouton.onclick = () => {
            this.epaisseur = +(/** @type {string} */ (bouton.dataset.epaisseurTrait));
            if (this.outil === "main") this.outil = "stylo";
            this.outils();
            this.majCurseur();
          })
      );
      /** Montre ou cache les outils de dessin. */
      const basculeDessin = () => {
        this.dessin = !this.dessin;
        if (this.dessin && this.outil === "main") this.outil = "stylo";
        if (!this.dessin) this.outil = "main";
        this.outils();
        this.majCurseur();
      };
      $("#tbDes", conteneur)?.addEventListener("click", basculeDessin);
      $("#tableauPointeur", conteneur)?.addEventListener("click", () => {
        this.pointeur = !this.pointeur;
        this.majPointeur();
        this.outils();
      });
      $("#tableauProjecteur", conteneur)?.addEventListener("click", () =>
        Crochets.annoncer("projecteur:demande", true)
      );
      $("#tbRid", conteneur)?.addEventListener("click", () => {
        this.rideau = this.rideau ? null : { y: 0.5 };
        this.majRideau();
        this.outils();
      });
    },
    /* chaque bouton d'action (en haut) et chaque outil propre au tableau (dans le dock) reçoit son geste */
    dockBrancherActions(acts, propres, enPlus) {
      /** @type {Object<string, () => void>} */
      const gestes = {
        acTxt: () => this.ajouterTexte("script"),
        acBulle: () => this.ajouterBulle(),
        acFleche: () => this.choisirFleche(),
        acBanque: () => BanqueImages.ouvrir(),
        acEti: () => this.ajouterEtiquettes(),
        acImg: () => this.ajouterImage(),
        acMod: () => this.modele(),
        acGris: () => this.regModele(modele => (modele.gris = !modele.gris)),
        /** Action « pas » : fait avancer le modèle d'une lettre à la fois (puis revient au modèle entier). */
        acPas: () =>
          this.regModele(modele => {
            const n = [...this.texteModele(modele)].length;
            modele.pas = modele.pas == null ? 0 : modele.pas + 1;
            if (modele.pas > n) modele.pas = null;
          }),
        /** Action « effacer le modèle » : vide le modèle, la marge et le pas. */
        acModX: () =>
          this.regModele(modele => {
            modele.lignes = {};
            modele.marge = {};
            modele.pas = null;
          }),
        lgSurl: () => OutilsLignes.choisir("surl"),
        lgRegle: () => OutilsLignes.choisir("regle"),
        lgRemp: () => OutilsLignes.choisir("remplir"),
        lgGomme: () => OutilsLignes.choisir("gomme"),
        /** Action « cacher le nombre » : montre ou cache le nombre de la bande. */
        acCache: () => {
          this.regler(x => (x.maths.cacheNombre = !x.maths.cacheNombre));
          this.majCache();
          this.outils();
        },
        acFlash: () => this.flash(),
        acMyst: () => this.mystere(),
        acAdditionner: () => Manip.choisir("additionner"),
        acPaquet: () => Manip.choisir("paquet"),
        acCasser: () => Manip.choisir("casser"),
        acColorier: () => Manip.choisir("colorier"),
        acGen: () => this.opsGenerer(),
        acCol: () => this.opsColonne(),
        acCorr: () => this.opsCorriger(),
        /** Action « vider » : efface toutes les cases des opérations posées. */
        acVide: () => {
          document.querySelectorAll("#surfaceDuTableau .operationPoseeTableau input.celluleNombre").forEach(i => {
            i.value = "";
            i.classList.remove("ok", "faux", "colonneAllumee", "montre");
          });
          this.colonnePas = 0;
          this.outils();
        },
      };
      acts.forEach(action => {
        const bouton = document.getElementById(action.id);
        if (bouton) bouton.onclick = action.faire || gestes[action.id];
      });
      [...(propres || []), ...enPlus].forEach(element => {
        const bouton = document.getElementById(element.id),
          { inactif } = element;
        if (bouton) bouton.onclick = inactif ? () => toast(inactif, "warn") : element.faire || gestes[element.id];
      });
    },
  })
);
