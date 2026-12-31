/* Préparer › Le jour et l'emploi du temps : joindre des consignes, un document, un site, une séance ou une fiche de
   préparation à une activité (s.ress), les retirer, les montrer en pastilles.
   Couche : fonctions (preparer/). Emploie journee/ (planComplet, etatJournee ; la visualisation : Visu, ressIc,
     RESS_IC ; les séances liées : SeancesLiees ; le cahier journal : CJ), les fiches de préparation et Annuler, et le
     socle. L'écran « Le jour » (apres-classe.js) s'y inscrit pour se redessiner (Ressources.declarerJour).
   Données : écrit le plan d'un jour par CJ.enregistrerPlan (Store « cj ») ou la liste que lui confie la grille
     (ecrire) ; un document joint est copié dans documents/journee du dossier de la classe, sans jamais en remplacer un
     autre (coeur/ranger-sans-remplacer.js).
   Accroches : aucune ; la grille de l'emploi du temps (edt-grille-panneau.js), l'édition d'un clic (edition-creneaux.js)
     et l'écran « Après la classe » l'appellent.
   Pourquoi ainsi : joindre est un geste de Préparer ; il était dans journee/visualisation.js, qui importerait alors Préparer. La visualisation, elle, ne fait qu'ouvrir ce qui est joint. */
import { Dialogue } from "../coeur/dialogues.js";
import { DOSSIER_NOM } from "../coeur/edition.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import {
  estDansLeDossier,
  memeNomDeFichier,
  phraseDesNomsChanges,
  rangerSansRemplacer,
} from "../coeur/ranger-sans-remplacer.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte } from "../coeur/temps.js";
import { direQuElleNEstPlusLa, rangDeLActiviteAffichee } from "../journee/activite-affichee.js";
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

/** Où se rangent les documents joints, dans le dossier de la classe. */
const DOSSIER_DES_DOCUMENTS_JOINTS = "documents/journee/";

/** Les noms des documents que des activités désignent déjà (jours préparés, emploi du temps, périodes particulières). Un
 *  document supprimé, ou pas encore arrivé d'un autre poste, garde ainsi son nom : l'activité qui le désigne n'en ouvrira
 *  jamais un autre à sa place. @returns {string[]} */
function nomsDesDocumentsJoints() {
  const { jours = {}, variantes = [] } = Store.get("edt"),
    prepares = Object.values(Store.get("cj").jours || {}),
    plans = [
      ...prepares.map(prepare => prepare?.plan),
      ...Object.values(jours),
      ...variantes.map(
        (/** @type {import("../journee/edt-modele.js").PeriodeParticuliere} */ { creneaux }) => creneaux
      ),
    ];
  return nomsJointsA(plans.flatMap(plan => plan || []));
}
/** Les noms des documents que ces activités désignent. @param {Creneau[]} activites @returns {string[]} */
function nomsJointsA(activites) {
  return activites
    .flatMap(creneau => creneau?.ressources || [])
    .map(ressource => ressource.chemin || "")
    .filter(chemin => chemin.startsWith(DOSSIER_DES_DOCUMENTS_JOINTS))
    .map(chemin => chemin.slice(DOSSIER_DES_DOCUMENTS_JOINTS.length));
}

/** une pièce jointe : « Voir » (icône et nom) et « Retirer » @param {Ressource} ressource @param {number} indice */
function pieceJointeHtml(ressource, indice) {
  return html`<span class="ressourcePastille" data-type-ressource="${ressource.type}"><button class="ressourceVoir" data-ressource-voir="${indice}" title="Voir">\
${iconeDeRessourceHtml(ressource)} ${Visu.libelle(ressource)}</button><button class="ressourceEnlever" \
data-ressource-enlever="${indice}" title="Retirer">${svg("fermer")}</button></span>`;
}

/** Détache d'une activité la pièce jointe que l'on voit, retrouvée par ce qu'elle dit : son rang a pu changer.
 *  @param {Creneau} activite la copie à modifier @param {Ressource} jointe @returns {boolean} false : elle n'y est plus */
function detacher(activite, jointe) {
  const texte = JSON.stringify(jointe),
    rang = (activite.ressources || []).findIndex(ressource => JSON.stringify(ressource) === texte);
  if (rang < 0) return false;
  activite.ressources?.splice(rang, 1);
  if (!activite.ressources?.length) delete activite.ressources;
  return true;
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
  /** Ajoute une ressource (fichier, lien, site) à une activité d'un jour. @param {Date} date @param {Creneau} creneau
   *  l'activité telle que l'écran la montre @param {string} type */
  ajouter(date, creneau, type) {
    return this.ajouterA(
      () => /** @type {Creneau[]} */ (planComplet(date) || []),
      nouveauPlan => this.enregistrer(date, nouveauPlan),
      creneau,
      type
    );
  },
  /** lire() : la liste des créneaux ; ecrire(nv) : l'enregistre (un jour préparé ou l'emploi du temps)
   *  @param {LireLesCreneaux} lire @param {EcrireLesCreneaux} ecrire @param {Creneau} affichee l'activité telle que l'écran
   *  la montre @param {string} type */
  async ajouterA(lire, ecrire, affichee, type) {
    const creneau = structuredClone(lire()[rangDeLActiviteAffichee(lire(), affichee)]);
    if (!creneau) return direQuElleNEstPlusLa(affichee);
    const ressource = await this.choisirUneRessource(creneau, type);
    if (!ressource) return;
    /* le plan a pu changer pendant le choix (un document joint à l'activité voisine, un cahier relu, un autre poste) : on
       part de celui d'aujourd'hui, où l'activité se retrouve par son identifiant */
    const plan = structuredClone(lire()),
      actuelle = plan[rangDeLActiviteAffichee(plan, creneau)];
    if (actuelle?.titre !== creneau.titre)
      return toast(`« ${creneau.titre} » a changé pendant ce temps : recommencez depuis l'activité.`, "warn");
    /* une fiche de préparation par activité, et un document une seule fois : le nouveau prend la place de l'ancien */
    const gardees = (actuelle.ressources || []).filter(autre =>
      type === "fiche" ? autre.type !== "fiche" : !ressource.chemin || autre.chemin !== ressource.chemin
    );
    actuelle.ressources = [...gardees, ressource];
    await ecrire(plan, "");
    if (type === "fiche") return FichesPrep.apresJoindre();
  },
  /** Fait choisir ce qui se joint à une activité ; null : abandon, ou refus déjà signalé. @param {Creneau} creneau
   *  @param {string} type @returns {Promise<?Ressource>} */
  async choisirUneRessource(creneau, type) {
    if (type === "seance") return SeancesLiees.choisir(creneau);
    if (type === "fiche") return FichesPrep.choisir(creneau);
    if (type === "site") return this.demanderSite(creneau);
    if (type !== "consignes") return this.rangerDocument(creneau);
    const texte = await Dialogue.saisir({
      titre: `Consignes : ${creneau.titre}`,
      multi: true,
      valeur: "",
      ok: "Joindre",
      aide: "Une consigne par ligne. Sur l'Accueil, le bouton « Consignes » les affiche en grand, avec un pictogramme pour chacune.",
    });
    return texte?.trim() ? { type, titre: "Consignes", texte: texte.trim() } : null;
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
  /** L'activité désigne déjà un document de ce nom, absent du dossier : effacé, ou pas encore arrivé d'un autre poste. Seul
   *  l'enseignant sait si celui qu'il joint est le même (null : abandon). @param {string} nom @returns {Promise<?boolean>} */
  demanderSiLeMeme(nom) {
    return Dialogue.ouvrir(
      html`<h3>Est-ce le même document ?</h3>
<p>Cette activité désigne déjà « ${nom} », qui n'est pas dans le dossier de la classe : il a été effacé, ou il n'est pas encore arrivé d'un autre ordinateur.</p>
<div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn" data-autre>Un autre document</button>\
<button class="btn actionPrincipale" data-ok>Le même, à remettre</button></div>`,
      /** @param {ElementDePage} dialogue @param {import("../coeur/dialogues.js").FermetureDeDialogue<boolean>} fermer */
      (dialogue, fermer) => {
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        elementExige("[data-autre]", dialogue).onclick = () => fermer(false);
        elementExige("[data-ok]", dialogue).onclick = () => fermer(true);
      }
    );
  },
  /** Un document choisi sur le disque, rangé dans documents/journee du dossier de la classe (null : abandon ou refus, déjà
   *  signalé). @param {Creneau} creneau celle qui le reçoit : le document qu'elle attend et qui manque reprend son nom
   *  @returns {Promise<?Ressource>} */
  async rangerDocument(creneau) {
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
      const dossier = await Store.sousDossier(["documents", "journee"], true),
        attendu = nomsJointsA([creneau]).find(nom => memeNomDeFichier(nom, reponse.name)),
        manque = !!attendu && !(await estDansLeDossier(dossier, attendu)),
        estLeMeme = manque && (await this.demanderSiLeMeme(attendu));
      if (estLeMeme === null) return null;
      /* le document que l'activité désigne a disparu et le voici : il reprend exactement son nom, le lien est réparé */
      const fichier = estLeMeme && attendu ? new File([reponse], attendu, { type: reponse.type }) : reponse,
        reserves = nomsDesDocumentsJoints().filter(nom => !(estLeMeme && memeNomDeFichier(nom, fichier.name))),
        range = await rangerSansRemplacer(dossier, fichier, reserves),
        nomChange = phraseDesNomsChanges([range]);
      if (nomChange) toast(nomChange, "warn", 9000);
      return { type: "doc", nom: range.nom, chemin: DOSSIER_DES_DOCUMENTS_JOINTS + range.nom };
    } catch (e) {
      toast(html`Impossible de ranger le document : ${/** @type {Error} */ (e).message}`, "warn");
      return null;
    }
  },
  /** Retire une pièce jointe d'une activité du jour. @param {Date} date @param {Creneau} creneau l'activité telle que
   *  l'écran la montre @param {Ressource|undefined} jointe la pièce que l'on voit */
  retirer(date, creneau, jointe) {
    const plan = structuredClone(/** @type {Creneau[]} */ (planComplet(date) || [])),
      activite = plan[rangDeLActiviteAffichee(plan, creneau)];
    if (!activite) return direQuElleNEstPlusLa(creneau);
    if (jointe && detacher(activite, jointe)) this.enregistrer(date, plan);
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
      const creneau = planJour[+(/** @type {string} */ (row.dataset.rangLigne))],
        titre = $(".journeeTexte", row);
      if (!creneau || !titre) return;
      titre.insertAdjacentHTML("beforeend", html`${Ressources.html(creneau)}`);
      const zone = /** @type {ElementDePage} */ (titre.lastElementChild);
      zone
        .querySelectorAll("[data-ressource-joindre]")
        .forEach(
          element =>
            (element.onclick = () =>
              Ressources.ajouter(date, creneau, /** @type {string} */ (element.dataset.ressourceJoindre)))
        );
      zone
        .querySelectorAll("[data-ressource-enlever]")
        .forEach(
          element =>
            (element.onclick = () =>
              Ressources.retirer(
                date,
                creneau,
                creneau.ressources?.[+(/** @type {string} */ (element.dataset.ressourceEnlever))]
              ))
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

export { detacher, Ressources };
