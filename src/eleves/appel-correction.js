/* Appel, correction : la fenêtre qui corrige un élève un jour donné (matin, après-midi, motif, note), ouverte depuis l'historique.
   Couche : fonctions (eleves/), partie d'Appel (voir appel.js). Emploie coeur/ (panneaux, stockage, code de protection) et
     eleves-et-appel.js.
   Données : corrige la section « appel » d'un jour (suivi/AAAA-MM-JJ.json) par ecrireAppel ; code demandé s'il est défini.
   Accroches : ajoute ses membres à Appel (declarerPartie) ; écran protégé « Corriger l'historique de l'appel ».
   Pourquoi ainsi : la fenêtre peut rester ouverte longtemps. La correction porte donc sur l'appel relu au moment d'enregistrer, et
     non sur celui d'avant : un autre poste a pu le changer, et l'élève être effacé. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { Code } from "../coeur/code-protection.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, maintenant, majuscule, texteDeLaDate } from "../coeur/temps.js";
import { apLigneCorrection } from "./appel-statistiques.js";
import { apHtmlCorriger, DEMI } from "./appel-vues.js";
import { Appel, appelDe, ecrireAppel } from "./appel.js";
import { appelCorrige, choixDeLaDemi, estUnEleve } from "./eleves-et-appel.js";

/** @typedef {import("./appel.js").AppelComplet} AppelComplet */
/** @typedef {import("./eleves-et-appel.js").NomDeDemi} NomDeDemi */
/** Les membres que cette partie ajoute à Appel. @typedef {{editer: (jourVise: string, nom: string) => Promise<void>,
 *    enregistrerLaCorrection: (jourVise: string, nom: string, choix: {matin: string, apm: string},
 *      saisie: {futur: boolean, motif: string, note: string}) => Promise<void>}} MembresDeLaCorrection */

/** Une note tapée et pas encore enregistrée est rendue après le code. */
const CORRIGER_L_APPEL = declarerEcranProtege("Corriger l'historique de l'appel", {
  fenetres: ["apEd"],
  saisies: "#appelEditionNote",
});

/** L'appel d'un jour tel qu'il est en ce moment, prêt à être corrigé : un jour passé sans appel l'après-midi a les absents du matin.
 *  @param {string} jourVise AAAA-MM-JJ */
async function appelACorriger(jourVise) {
  const appelJour = appelDe(await Store.lireCle("jour:" + jourVise));
  if (!appelJour.apm && jourVise !== texteDeLaDate(maintenant()))
    appelJour.apm = { absents: [...appelJour.matin.absents], valide: null };
  return appelJour;
}

/** @type {MembresDeLaCorrection & ThisType<AppelComplet>} */
const membresDeLaCorrection = {
  /** Enregistre la correction d'un élève sur l'appel tel qu'il est maintenant : il a pu changer depuis que la fenêtre est ouverte, et
   *  l'élève être effacé. */
  async enregistrerLaCorrection(jourVise, nom, choix, saisie) {
    const appelJour = await appelACorriger(jourVise);
    if (!estUnEleve(nom)) return void toast("Correction non enregistrée : cet élève n'est plus dans Glacis.", "warn");
    ecrireAppel(dateDuTexte(jourVise), appelCorrige(appelJour, nom, choix, saisie));
    toast(saisie.futur ? "Absence prévue corrigée." : "Appel corrigé.");
    this.rendreHist();
  },
  /** Ouvre la fenêtre de correction d'un élève pour un jour donné. */
  async editer(jourVise, nom) {
    if (!(await Code.exiger(CORRIGER_L_APPEL))) return;
    const date = dateDuTexte(jourVise),
      appelJour = await appelACorriger(jourVise);
    // ce qui est choisi au départ pour une demi-journée : absent, en retard ou présent
    const valeur = (/** @type {NomDeDemi} */ demiJournee) => choixDeLaDemi(appelJour, nom, demiJournee);
    Panneaux.fermer("apEd");
    Panneaux.ouvrir(
      "apEd",
      { titre: `${nom} · ${majuscule(dateTexte(date))}`, icone: "eleves", largeur: 46, h: 30 },
      conteneur => {
        const choix = { matin: valeur("matin"), apm: valeur("apm") },
          futur = jourVise > texteDeLaDate(maintenant());
        const noteEnregistree = appelJour.motifs[nom]?.note || "";
        let motif = appelJour.motifs[nom]?.motif || "Non précisé",
          note = noteEnregistree;
        /** Dessine la fenêtre de correction d'un élève : présent, absent ou en retard, matin et après-midi, motif et
         *  note. */
        const rendre = () => {
          // une ligne par demi-journée (présent, absent, en retard), puis le motif et la note ; pour un jour à venir, il n'y a pas de retard et les mots deviennent « absence prévue »
          const lignes = Object.entries(DEMI).map(([demiJournee, nomDeLaDemi]) =>
            apLigneCorrection(demiJournee, nomDeLaDemi, choix[/** @type {NomDeDemi} */ (demiJournee)], futur)
          );
          conteneur.innerHTML = html`${apHtmlCorriger(lignes, motif, noteEnregistree)}`;
          // la note en cours de frappe revient dans le champ, dont la valeur de départ reste celle enregistrée
          /** @type {HTMLInputElement} */ ($("#appelEditionNote", conteneur)).value = note;
          // un clic change le choix, mais garde d'abord le motif et la note déjà tapés : la fenêtre est redessinée
          conteneur.querySelectorAll("[data-demi-journee]").forEach(
            element =>
              (element.onclick = () => {
                motif = /** @type {HTMLInputElement} */ ($("#appelEditionMotif", conteneur)).value;
                note = /** @type {HTMLInputElement} */ ($("#appelEditionNote", conteneur)).value;
                choix[/** @type {NomDeDemi} */ (element.dataset.demiJournee)] = /** @type {"ok"|"abs"|"ret"} */ (
                  element.dataset.valeurChoisie
                );
                rendre();
              })
          );
          elementExige("#appelEditionAnnuler", conteneur).onclick = () => Panneaux.fermer("apEd");
          // Enregistrer : l'élève est retiré des listes d'absents et de retards, puis remis selon ce qui est choisi
          elementExige("#appelEditionEnregistrer", conteneur).onclick = async () => {
            const saisie = {
              futur,
              motif: /** @type {HTMLInputElement} */ ($("#appelEditionMotif", conteneur)).value,
              note: /** @type {HTMLInputElement} */ ($("#appelEditionNote", conteneur)).value.trim(),
            };
            Panneaux.fermer("apEd");
            await this.enregistrerLaCorrection(jourVise, nom, choix, saisie);
          };
        };
        rendre();
      }
    );
  },
};
Appel.declarerPartie(membresDeLaCorrection);
