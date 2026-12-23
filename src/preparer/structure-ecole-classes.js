/* STRUCTURE DE L'ÉCOLE, CLASSES : les gestes sur les cartes des classes (nom, enseignant, effectif par niveau,
   changer de rang, supprimer), puis l'impression de la structure.
   Couche : fonctions (preparer/). Partie de Structure (structure-ecole.js), ajoutée par Structure.declarerPartie ;
     emploie le socle (page, temps), les morceaux de page (structure-ecole-html.js) et l'impression A4.
   Données : aucune écriture directe ; chaque geste passe par Structure.modifier, qui range une copie des données.
   Accroches : aucune.
   Pourquoi ainsi : sortie de structure-ecole.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md
     § 2) ; ces gestes se branchent sur la page déjà dessinée par structure-ecole.js (rendreTout). */
import { elementExige } from "../coeur/page.js";
import { A4 } from "../documents/fiche-a4.js";
import { feuilleDeLaStructureImprimee, pageDeLaStructureImprimeeHtml } from "./structure-ecole-html.js";
import { Structure } from "./structure-ecole.js";

/** @typedef {import("./structure-ecole.js").Scenario} Scenario */
/** @typedef {import("./structure-ecole.js").MembresDesClasses} MembresDesClasses */
/** @typedef {import("./structure-ecole.js").MembresDuCoeurDeStructure} MembresDuCoeurDeStructure */

Structure.declarerPartie(
  /** @type {MembresDesClasses & ThisType<MembresDesClasses & MembresDuCoeurDeStructure>} */ ({
    /* les classes du scénario : en ajouter, imprimer, les régler */
    brancherClasses(zone, scenario) {
      // nouvelle classe vide, sans élève réparti
      elementExige("#structureAjouterClasse", zone).onclick = () =>
        this.modifier(x => {
          x.classes.push({ id: this.id(), nom: "", enseignant: "", repartition: {} });
        });
      elementExige("#seImp", zone).onclick = () => this.imprimer();
      // une carte par classe : nom, enseignant, effectif par niveau, changer de rang, supprimer
      zone.querySelectorAll(".structureClasse").forEach(card => {
        const i = +(/** @type {string} */ (card.dataset.classeIndice));
        elementExige(".structureNomDeClasse", card).onchange = evenement =>
          this.modifier(x => {
            x.classes[i].nom = /** @type {HTMLInputElement} */ (evenement.target).value.trim();
          });
        elementExige(".structureEnseignant", card).onchange = evenement =>
          this.modifier(x => {
            x.classes[i].enseignant = /** @type {HTMLInputElement} */ (evenement.target).value.trim();
          });
        // effectif d'un niveau dans cette classe : un champ vide retire le niveau de la classe
        card.querySelectorAll("[data-niveau-repartition]").forEach(
          champ =>
            (champ.onchange = () =>
              this.modifier(x => {
                const classe = x.classes[i];
                classe.repartition ||= {};
                const valeur = /** @type {string} */ (champ.value).trim();
                if (valeur === "") delete classe.repartition[/** @type {string} */ (champ.dataset.niveauRepartition)];
                else
                  classe.repartition[/** @type {string} */ (champ.dataset.niveauRepartition)] = Math.max(
                    0,
                    +valeur || 0
                  );
              }))
        );
        // avancer ou reculer la classe dans la liste (échange avec sa voisine)
        card.querySelectorAll("[data-deplacer-classe]").forEach(
          bouton =>
            (bouton.onclick = () =>
              this.modifier(x => {
                const k = i + +(/** @type {string} */ (bouton.dataset.deplacerClasse));
                if (k < 0 || k >= x.classes.length) return;
                [x.classes[i], x.classes[k]] = [x.classes[k], x.classes[i]];
              }))
        );
        elementExige("[data-supprimer-classe]", card).onclick = () =>
          this.modifier(x => {
            x.classes.splice(i, 1);
          });
      });
    },
    /** Prépare l'impression du scénario. */
    imprimer() {
      const scenario = /** @type {Scenario} */ (this.courant()),
        bornes = this.bilan(scenario);
      const pageImprimee = pageDeLaStructureImprimeeHtml(scenario, bornes, classe => this.nomAuto(classe));
      A4.imprimer("Structure de l'école", [pageImprimee], {
        orient: "paysage",
        css: feuilleDeLaStructureImprimee(),
      });
    },
  })
);
