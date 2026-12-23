/* Préparer › Le jour et l'emploi du temps : joindre des consignes, un document, un site, une séance ou une fiche de
   préparation à une activité (s.ress), les retirer, les montrer en pastilles.
   Couche : fonctions (preparer/). Emploie journee/ (planComplet, etatJournee ; la visualisation : Visu, ressIc,
     RESS_IC ; les séances liées : SeancesLiees ; le cahier journal : CJ), les fiches de préparation et Annuler, et le
     socle. L'écran « Le jour » (apres-classe.js) s'y inscrit pour se redessiner (Ressources.declarerJour).
   Données : écrit le plan d'un jour par CJ.enregistrerPlan (Store « cj ») ou la liste que lui confie la grille
     (ecrire) ; un document joint est copié dans documents/journee du dossier de la classe.
   Accroches : aucune ; la grille de l'emploi du temps (edt-grille-panneau.js), l'édition d'un clic (edition-creneaux.js)
     et l'écran « Après la classe » l'appellent.
   Pourquoi ainsi : joindre est un geste de Préparer ; il était dans journee/visualisation.js, qui importerait alors Préparer. La visualisation, elle, ne fait qu'ouvrir ce qui est joint. */
import { Dialogue } from "../coeur/dialogues.js";
import { DOSSIER_NOM } from "../coeur/edition.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte } from "../coeur/temps.js";
import { CahierJournal } from "../journee/cahier-journal.js";
import { etatJournee } from "../journee/deroule.js";
import { planComplet } from "../journee/edt-modele.js";
import { SeancesLiees } from "../journee/seances-liees.js";
import { iconeDeRessourceHtml, RESS_IC, Visu } from "../journee/visualisation.js";
import { Annuler } from "./annuler.js";
import { FichesPrep } from "./fiches-preparation.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").Ressource} Ressource */
/** @typedef {() => Creneau[]} LireLesCreneaux */
/** @typedef {import("./edition-creneaux.js").EcrireLesCreneaux} EcrireLesCreneaux */
/** @typedef {{rendre: function(object, boolean): void}} EcranDuJour l'écran « Le jour » (preparer/apres-classe.js) */

/** une pièce jointe : « Voir » (icône et nom) et « Retirer » @param {Ressource} ressource @param {number} indice */
function pieceJointeHtml(ressource, indice) {
  return html`<span class="ressourcePastille" data-type-ressource="${ressource.type}"><button class="ressourceVoir" data-ressource-voir="${indice}" title="Voir">\
${iconeDeRessourceHtml(ressource)} ${Visu.libelle(ressource)}</button><button class="ressourceEnlever" \
data-ressource-enlever="${indice}" title="Retirer">${svg("fermer")}</button></span>`;
}

/** Les pièces jointes d'une activité (consignes, document, site, séance, fiche) : les joindre, les retirer, les montrer
 *  (pastilles) ; une liste de créneaux se lit et s'écrit par deux fonctions (lire, ecrire). */
const Ressources = {
  /* l'écran « Le jour » (preparer/apres-classe.js : Apres) s'inscrit ici : il se redessine après un ajout ou un retrait
     (ce module n'importe pas Apres, qui l'importe) */
  /** @type {EcranDuJour|null} */
  jour: null,
  /** L'écran « Le jour » s'inscrit. @param {EcranDuJour} j */
  declarerJour(j) {
    this.jour = j;
  },
  /** Ajoute une ressource (fichier, lien, site) à une activité. @param {Date} date @param {number} i @param {string} type */
  ajouter(date, i, type) {
    return this.ajouterA(
      () => /** @type {Creneau[]} */ (planComplet(date) || []),
      nouveauPlan => this.enregistrer(date, nouveauPlan),
      i,
      type
    );
  },
  /** lire() : la liste des créneaux ; ecrire(nv) : l'enregistre (un jour préparé ou l'emploi du temps)
   *  @param {LireLesCreneaux} lire @param {EcrireLesCreneaux} ecrire @param {number} i @param {string} type */
  async ajouterA(lire, ecrire, i, type) {
    const plan = structuredClone(lire()),
      creneau = plan[i];
    if (!creneau) return;
    /** @type {Ressource|null} */
    let ressource = null;
    if (type === "consignes") {
      const titre = await Dialogue.saisir({
        titre: `Consignes : ${creneau.titre}`,
        multi: true,
        valeur: "",
        ok: "Joindre",
        aide: "Une consigne par ligne. Sur l'Accueil, le bouton 📋 les affiche en grand, avec un pictogramme pour chacune.",
      });
      if (!titre?.trim()) return;
      ressource = { type, titre: "Consignes", texte: titre.trim() };
    } else if (type === "seance") {
      ressource = await SeancesLiees.choisir(creneau);
      if (!ressource) return;
    } else if (type === "fiche") {
      /* une fiche de préparation par activité : la nouvelle remplace l'ancienne (preparer/fiches-preparation.js) */
      ressource = await FichesPrep.choisir(creneau);
      if (!ressource) return;
      creneau.ressources = [...(creneau.ressources || []).filter(autre => autre.type !== "fiche"), ressource];
      await ecrire(plan, "");
      return FichesPrep.apresJoindre();
    } else if (type === "site") {
      ressource = await this.demanderSite(creneau);
      if (!ressource) return;
    } else {
      ressource = await this.rangerDocument();
      if (!ressource) return;
    }
    creneau.ressources = [...(creneau.ressources || []), ressource];
    ecrire(plan, "");
  },
  /** un site joint : son adresse et le nom de son bouton (null : abandon) @param {Creneau} creneau */
  async demanderSite(creneau) {
    const resultat = await Dialogue.ouvrir(
      html`<h3>Site web : ${creneau.titre}</h3>\
<label>Adresse <input type="url" id="ressourceAdresse" placeholder="https://…" style="width:100%"></label>\
<label>Nom du bouton (facultatif) <input type="text" id="ressourceNom" style="width:100%"></label>
      <p class="small">Le site s'ouvrira dans sa propre fenêtre du navigateur (la plupart des sites refusent d'être affichés à l'intérieur d'une autre page).</p>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Joindre</button></div>`,
      /** @param {ElementDePage} dialogue
       *  @param {import("../coeur/dialogues.js").FermetureDeDialogue<{adresse: string, nom: string}>} fermer */
      (dialogue, fermer) => {
        dialogue.addEventListener("keydown", evenement => evenement.stopPropagation());
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        elementExige("[data-ok]", dialogue).onclick = () => {
          let adresse = /** @type {HTMLInputElement} */ ($("#ressourceAdresse", dialogue)).value.trim();
          if (!adresse) return toast("Écrivez l'adresse du site.", "warn");
          if (!/^https?:\/\//i.test(adresse)) adresse = "https://" + adresse;
          let nom = /** @type {HTMLInputElement} */ ($("#ressourceNom", dialogue)).value.trim();
          if (!nom) {
            try {
              nom = new URL(adresse).hostname.replace(/^www\./, "");
            } catch {
              nom = adresse;
            }
          }
          fermer({ adresse: adresse, nom });
        };
        setTimeout(() => elementExige("#ressourceAdresse", dialogue).focus(), 30);
      }
    );
    if (!resultat) return null;
    return { type: "site", url: resultat.adresse, nom: resultat.nom };
  },
  /* un document choisi sur le disque, rangé dans documents/journee du dossier de la classe (null : abandon ou refus,
     déjà signalé) */
  async rangerDocument() {
    if (!Store.dir) {
      toast(
        "Connectez le dossier « " +
          DOSSIER_NOM +
          " » (Réglages) pour joindre un document : il y sera rangé (documents/journee).",
        "warn"
      );
      return null;
    }
    if (EnLigne.reservee("fichier")) return null; // ce champ, hors de la page, échappe au garde-fou commun
    const reponse = await new Promise(accepter => {
      const champ = el("input", { type: "file", accept: ".pdf,.docx,image/*" });
      champ.onchange = () => accepter(/** @type {FileList} */ (champ.files)[0] || null);
      champ.click();
    });
    if (!reponse) return null;
    if (!/\.(pdf|docx|png|jpe?g|gif|webp|svg)$/i.test(reponse.name)) {
      toast("Choisissez un PDF, un document Word (.docx) ou une image.", "warn");
      return null;
    }
    try {
      const h = await (
          await Store.sousDossier(["documents", "journee"], true)
        ).getFileHandle(reponse.name, { create: true }),
        w = await h.createWritable();
      await w.write(reponse);
      await w.close();
    } catch (e) {
      toast(html`Impossible de ranger le document : ${/** @type {Error} */ (e).message}`, "warn");
      return null;
    }
    return { type: "doc", nom: reponse.name, chemin: "documents/journee/" + reponse.name };
  },
  /** Retire une ressource d'une activité du jour. @param {Date} date @param {number} i @param {number} k */
  retirer(date, i, k) {
    this.retirerA(
      () => /** @type {Creneau[]} */ (planComplet(date) || []),
      nouveauPlan => this.enregistrer(date, nouveauPlan),
      i,
      k
    );
  },
  /** Retire une ressource d'une activité (liste donnée). @param {LireLesCreneaux} lire @param {EcrireLesCreneaux} ecrire @param {number} i @param {number} k */
  retirerA(lire, ecrire, i, k) {
    const plan = structuredClone(lire());
    if (!plan[i]?.ressources) return;
    plan[i].ressources.splice(k, 1);
    if (!plan[i].ressources.length) delete plan[i].ressources;
    ecrire(plan, "");
  },
  /** pastilles compactes (colonnes de la semaine, emploi du temps) @param {Creneau} creneau */
  puces(creneau) {
    return creneau.ressources?.length
      ? html`<span class="ressourcesPuces">${creneau.ressources.map(
          (ressource, indice) =>
            html`<span class="ressourcePastille" data-type-ressource="${ressource.type}">\
<button class="ressourceVoir" data-ressource-voir="${indice}" title="Voir">${iconeDeRessourceHtml(ressource)} ${Visu.libelle(ressource)}</button>\
<button class="ressourceEnlever" data-ressource-enlever="${indice}" title="Retirer">${svg("fermer")}</button></span>`
        )}</span>`
      : "";
  },
  /** Branche les puces de ressources d'une activité. @param {ElementDePage} zone @param {LireLesCreneaux} lire @param {EcrireLesCreneaux} ecrire */
  brancherPuces(zone, lire, ecrire) {
    zone.querySelectorAll("[data-rang-creneau] [data-ressource-voir]").forEach(
      element =>
        (element.onclick = evenement => {
          evenement.stopPropagation();
          const creneau =
            lire()[
              +(
                /** @type {string} */ (
                  /** @type {ElementDePage} */ (element.closest("[data-rang-creneau]")).dataset.rangCreneau
                )
              )
            ];
          Visu.ouvrir(
            /** @type {Ressource[]} */ (creneau.ressources)[+(/** @type {string} */ (element.dataset.ressourceVoir))],
            creneau
          );
        })
    );
    zone.querySelectorAll("[data-rang-creneau] [data-ressource-enlever]").forEach(
      element =>
        (element.onclick = evenement => {
          evenement.stopPropagation();
          this.retirerA(
            lire,
            ecrire,
            +(
              /** @type {string} */ (
                /** @type {ElementDePage} */ (element.closest("[data-rang-creneau]")).dataset.rangCreneau
              )
            ),
            +(/** @type {string} */ (element.dataset.ressourceEnlever))
          );
        })
    );
  },
  /** @param {Date} date @param {Creneau[]} plan */
  enregistrer(date, plan) {
    Annuler.lot(`Documents joints du ${dateTexte(date)}`, () => CahierJournal.enregistrerPlan(date, plan, true));
    /** @type {EcranDuJour} */ (this.jour).rendre(etatJournee(), true);
  },
  /** les ressources jointes sous chaque activité de l'écran de préparation @param {Date} date @param {?ElementDePage} [racine] */
  brancherPrep(date, racine = $("#apresClassePreparation")) {
    const planJour = /** @type {Creneau[]} */ (planComplet(date) || []);
    if (!racine) return;
    racine.querySelectorAll(".ligneJour.ligneDePreparation[data-rang-ligne]").forEach(row => {
      const i = +(/** @type {string} */ (row.dataset.rangLigne)),
        creneau = planJour[i],
        titre = $(".journeeTexte", row);
      if (!creneau || !titre) return;
      titre.insertAdjacentHTML("beforeend", html`${Ressources.html(creneau)}`);
      const zone = /** @type {ElementDePage} */ (titre.lastElementChild);
      zone
        .querySelectorAll("[data-ressource-joindre]")
        .forEach(
          element =>
            (element.onclick = () =>
              Ressources.ajouter(date, i, /** @type {string} */ (element.dataset.ressourceJoindre)))
        );
      zone
        .querySelectorAll("[data-ressource-enlever]")
        .forEach(
          element =>
            (element.onclick = () =>
              Ressources.retirer(date, i, +(/** @type {string} */ (element.dataset.ressourceEnlever))))
        );
      zone
        .querySelectorAll("[data-ressource-voir]")
        .forEach(
          element =>
            (element.onclick = () =>
              Visu.ouvrir(
                /** @type {Ressource[]} */ (creneau.ressources)[
                  +(/** @type {string} */ (element.dataset.ressourceVoir))
                ],
                creneau
              ))
        );
    });
    racine.querySelector(".journeeRessources")?.setAttribute("data-tour", "prep.ressources"); // repère des tutoriels : la première activité
  },
  /** les pastilles des documents joints d'une activité et le bouton pour en joindre @param {Creneau} creneau */
  html(creneau) {
    return html`<span class="journeeRessources">${(creneau.ressources || []).map(pieceJointeHtml)}
    <span class="ressourceAjouter"><span class="small">Documents joints :</span>\
<button class="btn mini" data-ressource-joindre="consignes" title="Des consignes, affichées en grand sur \
l'Accueil">${RESS_IC["consignes"]} Consignes</button>\
<button class="btn mini" data-ressource-joindre="doc" title="Un PDF, un document Word ou une \
image">${RESS_IC["doc"]} Document</button><button class="btn mini" data-ressource-joindre="site" title="Un site \
web (il s'ouvrira dans sa propre fenêtre)">${RESS_IC["site"]} Site</button>\
<button class="btn mini" data-ressource-joindre="seance" title="Une séance enregistrée d'un tableau ou des \
rituels : elle s'ouvrira d'un clic depuis l'Accueil">${svg("tableau")} Séance</button>\
<button class="btn mini" data-ressource-joindre="fiche" title="Une fiche de préparation : « En ce moment » et \
« Consignes » la liront pendant l'activité">${svg("fichePrep")} Fiche</button></span></span>`;
  },
};

export { Ressources };
