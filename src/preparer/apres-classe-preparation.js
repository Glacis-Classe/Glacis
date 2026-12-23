/* PRÉPARER › LE JOUR, PRÉPARATION : l'écran du jour à préparer : la liste des activités du jour (htmlPrep, cartePrep),
   ses boutons (brancherPrep), le glisser, l'édition d'un clic et le panneau de la grille (brancherPrepListe), la séance du jour,
   le matériel et les documents liés de chaque activité (brancherPrepLignes). Partie de l'objet Apres.
   Couche : fonctions (preparer/). Partie d'Apres (apres-classe.js), ajoutée par Apres.declarerPartie ; emploie la grille
     horaire (EdtGrille : le panneau d'une activité), l'édition d'un clic, le glisser des créneaux, les pièces jointes
     (ressources.js), le cahier journal Word et les morceaux de page (apres-classe-html.js).
   Données : écrit le plan d'un jour par Apres.enregistrerPlan, chaque changement annulable (Annuler) ; rien d'autre.
   Accroches : aucune.
   Pourquoi ainsi : sortie de apres-classe.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md
     § 2) ; la préparation forme un tout, séparé du bilan. brancherPrep est coupé en trois gestes. */
import { ajouterJours, Calendrier } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { dateTexte, heureTexte, JOURS, majuscule, minutesDepuisMinuit, plage, texteDeLaDate } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { Visionneuse } from "../documents/documents.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { Rappels } from "../entete/rappels.js";
import { CahierJournalWord } from "../journee/cahier-journal-word.js";
import { CahierJournal } from "../journee/cahier-journal.js";
import { Apercu, couleur, etatJournee } from "../journee/deroule.js";
import { creneaux, planComplet, planDuJour } from "../journee/edt-modele.js";
import { Creneaux, GlisserC } from "../journee/glisser-creneaux.js";
import { documentsLies } from "../journee/rapport.js";
import { lieuTexte, rendreJournee } from "../journee/rendu.js";
import { Annuler } from "./annuler.js";
import { infosDuJourHtml, pastilleDeNiveauHtml, sourceDuPlanHtml } from "./apres-classe-html.js";
import { Apres } from "./apres-classe.js";
import { EditionDesCreneaux } from "./edition-creneaux.js";
import { EdtChrono } from "./edt-chrono.js";
import { EdtGrille } from "./edt-grille.js";
import { Ressources } from "./ressources.js";

/** La grille de l'emploi du temps (edt-grille.js) avec le panneau que lui ajoute edt-grille-panneau.js.
 *  @typedef {typeof EdtGrille & {panneau: () => void}} GrilleAvecPanneau */
/** L'activité choisie dans la grille. @typedef {{cle: string, id?: string, i: number, nouveau: boolean}} SelectionDeLaGrille */
/** @typedef {import("./apres-classe.js").CreneauDuJour} CreneauDuJour */
/** @typedef {import("./apres-classe.js").MembresDuCoeurDApres} MembresDuCoeurDApres */
/** @typedef {import("./apres-classe.js").MembresDeLaPreparation} MembresDeLaPreparation */

/** Une pause du jour : une bande rayée avec son heure, son titre et ses horaires.
 *  @param {CreneauDuJour} seance @param {number} i @returns {string} */
function carteDePauseHtml(seance, i) {
  return html`<div class="ligneJour journeePause" data-rang-creneau="${i}" style="--c:${couleur(seance.type)}" title="Cliquer : modifier"><span class="heureDeLigne" \
data-poi title="Glisser pour déplacer · clic : modifier">${heureTexte(minutesDepuisMinuit(seance.debut))}</span>\
<span class="journeePauseTitre">${svg(seance.icone || "soleil")}<b class="creneauTitre">${seance.titre}</b><span class="creneauPlage">${plage(seance)}</span></span></div>`;
}

Apres.declarerPartie(
  /** @type {MembresDeLaPreparation & ThisType<MembresDeLaPreparation & MembresDuCoeurDApres>} */ ({
    /* ----- préparer un jour ----- */
    htmlPrep(date) {
      const planJour = /** @type {CreneauDuJour[]} */ (planComplet(date) || []),
        plan = planDuJour(date),
        tags = Calendrier.tags(date),
        rap = Rappels.liste().filter(
          (/** @type {{type: string}} */ rappel) =>
            Rappels.concerne(rappel, date) && (rappel.type === "alarme" || Rappels.notesVisibles())
        );
      const enCours = this.prep && etatJournee().type === "cours";
      const premier = planJour.findIndex(
        seance => seance.type !== "pause" && !(seance.niveau && !niveauxClasse().includes(seance.niveau))
      ); // repère @prep.contenu
      const retour = enCours
        ? html`<button class="btn" id="apresClasseRetour">${svg("precedent")} Revenir à la journée en cours</button>`
        : "";
      const word =
        vue === "prep"
          ? ""
          : html`<button class="btn" id="apresClasseCahierWord" title="Créer le cahier journal Word de cette semaine, \
déjà rempli avec l'emploi du temps et ce qui est préparé">${svg("word")} Cahier \
journal Word</button>`;
      return html`<div class="journeeEntete" data-tour="prep.date"><div><div class="etiquetteTitre">Préparer</div>\
<h2><button class="btn nav" data-jour-preparation="-1" title="Jour de classe précédent">‹</button> ${majuscule(dateTexte(date))} \
<button class="btn nav" data-jour-preparation="1" title="Jour de classe suivant">›</button></h2>\
</div><span style="flex:1"></span>
        ${retour}
        ${word}<button class="btn" id="apresClasseVoir" title="Voir cette journée sur l'Accueil, comme en classe (aperçu : rien n'est enregistré)">${svg("oeil")} Voir en classe</button>
        <span class="journeeEnteteVide"></span></div>
      <div class="journeeSource small"><span class="journeeSourceLibelle">${sourceDuPlanHtml(plan)}</span>
        Ce qui est écrit ici ne vaut que pour ce jour : l'emploi du temps ne change pas. Un clic sur une \
activité ouvre son panneau (titre, matière, horaires, description…), le même que dans l'emploi du temps.</div>
      ${infosDuJourHtml(tags, rap)}
      <div class="journeeListe" data-tour="prep.liste">${Creneaux.html(
        planJour,
        (/** @type {number} */ i, /** @type {CreneauDuJour} */ seance) => this.cartePrep(seance, i, i === premier, date)
      )}<button class="btn editeurAjouter" \
data-add title="Ajouter une activité après la dernière">${svg("ajouter")} Ajouter une activité</button></div>`;
    },
    /* une activité du jour : la même carte que la grille de Préparer (11 novembre 2026) — teinte et liseré de la matière,
     horaire à côté du titre, description de l'emploi du temps, puis « Séance du jour » et « Matériel » à écrire ; une
     pause est une bande rayée. Un clic hors des champs ouvre le panneau commun (preparer/edt-grille.js) ; l'heure se
     glisse pour déplacer l'activité (glisser-creneaux.js). */
    cartePrep(seance, i, premier, date) {
      if (seance.niveau && !niveauxClasse().includes(seance.niveau)) return "";
      const niveau = pastilleDeNiveauHtml(seance);
      if (seance.type === "pause") return carteDePauseHtml(seance, i);
      const pastilleHtml = EdtChrono.pastille(seance, date),
        lieu = lieuTexte(seance),
        contenu = premier ? html` data-tour="prep.contenu"` : "";
      return html`<div class="ligneJour ligneDePreparation${seance.report ? " seanceReportee" : ""}${seance.parallele ? " enParallele" : ""}" data-rang-ligne="${i}" data-rang-creneau="${i}" \
        style="--c:${couleur(seance.type)}">
      <span class="heureDeLigne" data-poi title="Glisser pour déplacer l'activité · clic : la modifier">${pastilleHtml}${heureTexte(minutesDepuisMinuit(seance.debut))}</span>\
<div class="pictoActivite" style="background:${couleur(seance.type)}" title="Cliquer : modifier l'activité">${svg(/** @type {string} */ (seance.icone))}</div>
      <div class="journeeTexte"><div class="journeeTitre" title="Cliquer : titre, matière, horaires, description…">${niveau}<b class="creneauTitre">${seance.titre}</b>\
<span class="creneauPlage">${plage(seance)}</span>${lieu && html`<span class="lieuActivite">${lieu}</span>`}</div>
        ${seance.detail && html`<div class="journeeDetail">${seance.detail}</div>`}
        <textarea class="journeeContenu"${contenu} rows="1" placeholder="Séance du jour : ce que je fais ce jour-là" aria-label="Séance du jour">${seance.contenu || ""}</textarea>
        <input class="journeeMateriel" placeholder="Matériel à préparer" aria-label="Matériel" value="${seance.materiel || ""}">
        <span class="journeeDocuments"></span></div></div>`;
    },
    /** Branche les boutons de la préparation. @param {Date} date @param {ParentNode} [racine] */
    brancherPrep(date, racine = document) {
      const bloc = /** @type {ElementDePage} */ ($("#apresClassePreparation", racine)),
        planJour = /** @type {CreneauDuJour[]} */ (planComplet(date) || []);
      bloc.querySelectorAll("[data-jour-preparation]").forEach(
        element =>
          (element.onclick = () => {
            let jourChoisi = new Date(date);
            for (let k = 0; k < 60; k++) {
              jourChoisi = ajouterJours(jourChoisi, +(/** @type {string} */ (element.dataset.jourPreparation)));
              if (creneaux(jourChoisi)?.length) break;
            }
            this.datePrep = jourChoisi;
            this.rendre(etatJournee(), true);
          })
      );
      $("#apresClasseRetour", bloc)?.addEventListener("click", () => {
        this.prep = false;
        this.datePrep = null;
        rendreJournee(true);
      });
      $("#apresClasseRevenirAuType", bloc)?.addEventListener("click", async () => {
        if (
          !(await Dialogue.confirmer(
            html`Effacer la préparation du ${dateTexte(date)} et revenir à l'emploi du temps ?`,
            {
              ok: "Revenir à l'emploi du temps",
              danger: true,
            }
          ))
        )
          return;
        const message = html`${majuscule(dateTexte(date))} : retour à l'emploi du temps.`;
        await Annuler.lot(Annuler.texte(message), () => CahierJournal.effacerJour(date), message);
        this.rendre(etatJournee(), true);
      });
      this.brancherPrepListe(date, bloc);
      this.brancherPrepLignes(date, bloc, planJour);
      /* cahier journal Word de la semaine (cahier-journal-word.js), aperçu en classe (Apercu), ressources jointes (visualisation.js) */
      const w = $("#apresClasseCahierWord", bloc);
      if (w) w.onclick = () => CahierJournalWord.exporter(date);
      const x = $("#apresClasseVoir", bloc);
      if (x) x.onclick = () => Apercu.ouvrir(date);
      Ressources.brancherPrep(date, bloc);
    },
    /* la liste des activités du jour : glisser, l'édition d'un clic, le panneau de la grille ; chaque changement s'annule
     (preparer/annuler.js) : le message qui suit porte « Annuler » */
    brancherPrepListe(date, bloc) {
      /* l'activité en cours reste la même et la Journée suit : EdtDonnees.ecrireCj (edt-modele.js) */
      const ecrire = Annuler.envelopper(
        (/** @type {CreneauDuJour[]} */ niveau, /** @type {string|undefined} */ message) => {
          this.enregistrerPlan(date, niveau, true);
          if (message) toast(message);
          this.rendre(etatJournee(), true);
        },
        `du ${dateTexte(date)}`
      );
      const lire = () => /** @type {CreneauDuJour[]} */ (planComplet(date) || []),
        liste = /** @type {ElementDePage} */ ($(".journeeListe", bloc));
      GlisserC.brancher(liste, { lire, ecrire });
      /* titre, matière, horaires, niveau, description, lieu, séance du jour, documents… : le panneau de la grille
       (preparer/edt-grille.js), commun à La semaine et à l'emploi du temps ; il reste sur son activité quand la liste est redessinée */
      const cle = "jour:" + texteDeLaDate(date),
        colonne = {
          cle,
          nomJour: `${majuscule(JOURS[date.getDay()])} ${date.getDate() === 1 ? "1er" : date.getDate()}`,
          lire,
          ecrire,
        };
      /** Ouvre l'éditeur d'une activité. @param {number} i @param {boolean} [nouveau] */
      const ouvrir = (i, nouveau) => {
        const seance = lire()[i];
        if (!seance) return;
        EdtGrille.retablir({ colonnes: [colonne] });
        EdtGrille.retablir({ quoi: "jour" });
        EdtGrille.retablir({ selection: { cle, id: seance.id, i, nouveau: !!nouveau } });
        /** @type {GrilleAvecPanneau} */ (EdtGrille).panneau();
      };
      EditionDesCreneaux.brancher(liste, { lire, ecrire, ouvrir: (/** @type {number} */ i) => ouvrir(i, true) });
      liste.addEventListener("click", evenement => {
        if (
          Date.now() - /** @type {number} */ (/** @type {typeof GlisserC & {fin?: number}} */ (GlisserC).fin || 0) <
          350
        )
          return;
        if (
          /** @type {HTMLElement} */ (evenement.target).closest(
            "textarea, input, button, a, select, .journeeRessources, .journeeDocuments, [data-ins], [data-lib], [data-add]"
          )
        )
          return;
        const cible = /** @type {HTMLElement} */ (evenement.target).closest(".ligneJour[data-rang-creneau]");
        if (cible) ouvrir(+(/** @type {string} */ (/** @type {HTMLElement} */ (cible).dataset.rangCreneau)));
      });
      if (/** @type {SelectionDeLaGrille|null} */ (EdtGrille.selection)?.cle?.startsWith("jour:")) {
        if (/** @type {SelectionDeLaGrille} */ (/** @type {unknown} */ (EdtGrille.selection)).cle !== cle)
          EdtGrille.fermer();
        else {
          EdtGrille.retablir({ colonnes: [colonne] });
          EdtGrille.retablir({ quoi: "jour" });
          if (!$("#panneauEdit")?.contains(document.activeElement))
            /** @type {GrilleAvecPanneau} */ (EdtGrille).panneau();
          else
            $(
              `.ligneJour[data-rang-creneau="${/** @type {SelectionDeLaGrille} */ (/** @type {unknown} */ (EdtGrille.selection)).i}"]`,
              bloc
            )?.classList.add("elementChoisi");
        }
      }
    },
    /* sous chaque activité : la séance du jour (contenu), le matériel, les documents liés */
    brancherPrepLignes(date, bloc, planJour) {
      bloc.querySelectorAll(".ligneJour.ligneDePreparation").forEach(ligne => {
        const i = +(/** @type {string} */ (ligne.dataset.rangLigne)),
          seance = planJour[i],
          champContenu = /** @type {ElementDePage} */ ($(".journeeContenu", ligne)),
          champMateriel = /** @type {ElementDePage} */ ($(".journeeMateriel", ligne));
        const ajuster = () => {
          champContenu.style.height = "auto";
          champContenu.style.height = champContenu.scrollHeight + "px";
        };
        ajuster();
        champContenu.oninput = ajuster;
        [champContenu, champMateriel].forEach(saisie => {
          saisie.onkeydown = evenement => {
            if (evenement.key === "Escape") {
              saisie.blur();
              return;
            } // Échap quitte le champ (et ferme le panneau)
            evenement.stopPropagation();
            if (evenement.key === "Enter" && (saisie === champMateriel || !evenement.shiftKey)) {
              evenement.preventDefault();
              saisie.blur();
            }
          };
          saisie.onchange = () => {
            const plan = structuredClone(/** @type {CreneauDuJour[]} */ (planComplet(date)));
            const creneau = plan[i];
            const champ = saisie === champContenu ? "contenu" : "materiel",
              texte = /** @type {string} */ (saisie.value).trim();
            if (texte) creneau[champ] = texte;
            else delete creneau[champ];
            Annuler.lot(`${champ === "contenu" ? "Contenu" : "Matériel"} de « ${seance.titre} »`, () =>
              this.enregistrerPlan(date, plan, true)
            );
          };
        });
        /** @type {Array<{nom: string, h: FileSystemFileHandle}>} */ (documentsLies(seance)).forEach(document => {
          const boutonDuDocument = el(
            "button",
            { class: "btn mini boutonDocumentCreneau" },
            html`${svg("fichier")} ${document.nom.replace(/\.[^.]+$/, "")}`
          );
          boutonDuDocument.onclick = async () =>
            Visionneuse.ouvrirFichier(await document.h.getFile(), null, document.nom);
          elementExige(".journeeDocuments", ligne).append(boutonDuDocument);
        });
      });
    },
  })
);
