/* Rappels, le formulaire : la saisie d'une alarme ou d'une note, ses branchements, l'enregistrement et les sons d'une alarme.
   Couche : fonctions (entete/). Partie de Rappels (rappels.js), ajoutée par Rappels.declarerPartie ; emploie le socle,
     calendrier/calendrier.js et rappels-sonnerie.js.
   Données : écrit la liste des rappels par Rappels.sauver (jamais directement).
   Accroches : aucune.
   Pourquoi ainsi : voir rappels-panneau.js (Rappels tient en plusieurs fichiers pour rester lisible). */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, esc, html } from "../coeur/page.js";
import { dateTexte, maintenant, texteDeLaDate } from "../coeur/temps.js";
import { Rappels, RP_JOURS, Sonnerie } from "./rappels.js";

/** @typedef {import("./rappels.js").Rappel} Rappel */
/** @typedef {import("./rappels.js").Entree} Entree */

/** Les avances proposées pour une alarme (minutes avant l'heure, libellé). @type {[number, string][]} */
const RP_AVANCE = [
  [0, "à l'heure"],
  [5, "5 min avant"],
  [10, "10 min avant"],
  [15, "15 min avant"],
  [30, "30 min avant"],
  [60, "1 h avant"],
];
/** Formulaire : ce qui manque pour enregistrer (texte, date, jours, heure), ou rien. @param {import("./rappels.js").BrouillonDeRappel} x @returns {string} */
function erreurDuFormulaire(x) {
  if (!x.texte) return "Écrivez de quoi il faut se souvenir.";
  if (x.quand === "date" && !x.date) return "Choisissez la date.";
  if (x.quand === "semaine" && !x.jours?.length) return "Cochez au moins un jour.";
  if (x.type === "alarme" && !/^\d\d:\d\d$/.test(x.heure || "")) return "Choisissez l'heure.";
  return "";
}
/** Le rappel à ranger, construit d'après le formulaire (les champs dans l'ordre où ils sont enregistrés).
 *  @param {import("./rappels.js").BrouillonDeRappel} x @returns {Rappel} */
function rappelDuFormulaire(x) {
  /** @type {Rappel} */
  const rappel = { id: x.id || "r" + Date.now().toString(36), type: x.type, texte: x.texte, quand: x.quand };
  // une date : celle choisie, sinon aujourd'hui pour un nouveau rappel (un rappel modifié garde la sienne, ajoutée plus loin)
  if (x.quand === "date") rappel.date = x.date;
  else if (!(x.date && x.id)) rappel.date = texteDeLaDate(maintenant());
  if (x.quand === "semaine") rappel.jours = x.jours;
  if (x.type === "alarme")
    Object.assign(rappel, { heure: x.heure, avance: x.avance || 0, son: !!x.son, sonId: x.sonId || "carillon" });
  if (x.type === "note" && x.quand === "date" && x.garder === false) rappel.garder = false;
  if (x.fini) Object.assign(rappel, { fini: true, finiLe: x.finiLe });
  if (x.fait) rappel.fait = x.fait;
  return rappel;
}
/* formulaire : les deux boutons du bas */
/** Le champ de formulaire d'un sélecteur : il est dans le formulaire qui vient d'être dessiné.
 *  @param {string} selecteur @param {ParentNode} racine @returns {HTMLInputElement} */
const champ = (selecteur, racine) => /** @type {HTMLInputElement} */ ($(selecteur, racine));
const ANNULER_ENREGISTRER_RAPPEL = html`<button class="btn" id="boutonAnnulerRappel">Annuler</button><button class="btn actionPrincipale" id="boutonEnregistrerRappel">Enregistrer</button>`;
/* formulaire : les trois façons de revenir d'un rappel */
const QUAND_REVIENT = /** @type {[string, string][]} */ ([
  ["date", "📅 Un jour précis"],
  ["semaine", "Chaque semaine"],
  ["classe", "Chaque jour de classe"],
]);
/** Formulaire, « Chaque semaine » : une case par jour de classe. @param {import("./rappels.js").BrouillonDeRappel} x */
function joursDeLaSemaineHtml(x) {
  const jour = (/** @type {[number, string]} */ [j, nom]) =>
    html`<label class="caseACocher"><input type="checkbox" data-jour-semaine="${j}"${(x.jours || []).includes(j) && html` checked`}> ${nom}</label>`;
  return html`<div class="joursSemaineRappel">${RP_JOURS.map(jour)}</div>`;
}
/** Formulaire d'une note : jusqu'à quand elle reste en jaune. @param {import("./rappels.js").BrouillonDeRappel} x */
function noteEnJauneHtml(x) {
  const quand = x.quand === "date" ? "ce jour-là" : "ces jours-là";
  return html`<p class="small">La note reste en jaune ${quand}, jusqu'à ce que vous la cochiez.</p>`;
}

/** @typedef {import("./rappels.js").BrouillonDeRappel} BrouillonDeRappel */
/** @typedef {import("./rappels.js").OngletDesNotes} OngletDesNotes */
/** Les membres que cette partie ajoute à Rappels : les gestes de l'onglet Alarmes, puis la saisie d'une alarme (ou d'une
 *  note ancienne). « lire » recopie le formulaire dans le rappel en cours avant de le redessiner.
 *  @typedef {{brancherSons: (conteneur: HTMLElement) => void, brancherAlarmes: (conteneur: HTMLElement) => void,
 *    formulaire: () => void, formulaireAlarme: () => void,
 *    htmlFormulaire: (x: BrouillonDeRappel, estAlarme: boolean, nouveau: boolean) => string,
 *    formulaireJourHtml: (x: BrouillonDeRappel, estAlarme: boolean) => string,
 *    formulaireHeureEtSonHtml: (x: BrouillonDeRappel) => string,
 *    lireFormulaire: (conteneur: HTMLElement, x: BrouillonDeRappel) => void,
 *    brancherJourEtSon: (conteneur: HTMLElement, x: BrouillonDeRappel, lire: () => void) => void,
 *    brancherChoix: (conteneur: HTMLElement, x: BrouillonDeRappel, lire: () => void) => void,
 *    brancherEnregistrer: (conteneur: HTMLElement, x: BrouillonDeRappel, lire: () => void) => void}} MembresDuFormulaireDesRappels */

Rappels.declarerPartie(
  /** @satisfies {MembresDuFormulaireDesRappels & ThisType<import("./rappels.js").MembresDesRappels>} */ ({
    /* la section « Sons des alarmes » : volume, écoute, ajout et retrait d'un son */
    brancherSons(conteneur) {
      champ("#rappelBoutonSons", conteneur).onclick = () => {
        this.voirSons = !this.voirSons;
        this.rendre();
      };
      $("#curseurVolumeSonnerie", conteneur)?.addEventListener("input", evenement => {
        Sonnerie.retenirVolume(+(/** @type {HTMLInputElement} */ (evenement.target).value));
        Sonnerie.regler(+(/** @type {HTMLInputElement} */ (evenement.target).value));
      });
      $("#curseurVolumeSonnerie", conteneur)?.addEventListener("change", () => Sonnerie.essai("carillon"));
      conteneur
        .querySelectorAll("[data-ess]")
        .forEach(
          (/** @type {HTMLElement} */ element) =>
            (element.onclick = () => Sonnerie.essai(/** @type {string} */ (element.dataset.ess)))
        );
      conteneur.querySelectorAll("[data-retirer-son]").forEach(
        (/** @type {HTMLElement} */ element) =>
          (element.onclick = async () => {
            if (
              await Dialogue.confirmer("Retirer ce son ? Les alarmes qui l'utilisent reprendront le carillon.", {
                ok: "Retirer",
                danger: true,
              })
            ) {
              Sonnerie.retirer(/** @type {string} */ (element.dataset.retirerSon));
              this.rendre();
            }
          })
      );
      $("#rappelImporterSonneriePanneau", conteneur)?.addEventListener("click", () =>
        champ("#rappelChampFichierSonneriePanneau", conteneur).click()
      );
      $("#rappelChampFichierSonneriePanneau", conteneur)?.addEventListener("change", async evenement => {
        const fichier = /** @type {HTMLInputElement} */ (evenement.target).files?.[0];
        if (fichier && (await Sonnerie.importer(fichier))) this.rendre();
      });
    },
    /* cocher, noter, modifier, supprimer, créer un rappel ; déplier la liste complète */
    brancherAlarmes(conteneur) {
      // cocher un rappel, ou le marquer comme vu
      /** @type {NodeListOf<HTMLInputElement>} */ (conteneur.querySelectorAll("[data-cocher]")).forEach(
        i => (i.onchange = () => this.cocher(i.dataset.cocher, i.checked))
      );
      conteneur
        .querySelectorAll("[data-rappel-vu]")
        .forEach(
          (/** @type {HTMLElement} */ element) => (element.onclick = () => this.marquerVu(element.dataset.rappelVu))
        );
      // modifier : on travaille sur une copie, rangée seulement par « Enregistrer »
      conteneur.querySelectorAll("[data-modifier]").forEach(
        (/** @type {HTMLElement} */ element) =>
          (element.onclick = (/** @type {Event} */ evenement) => {
            evenement.preventDefault();
            this.edition = /** @type {Rappel} */ (
              structuredClone(
                this.liste().find((/** @type {Rappel} */ rappel) => rappel.id === element.dataset.modifier)
              )
            );
            this.rendre();
          })
      );
      // supprimer demande d'abord une confirmation
      conteneur.querySelectorAll("[data-sup]").forEach(
        (/** @type {HTMLElement} */ element) =>
          (element.onclick = async () => {
            const rappel = this.liste().find((/** @type {Rappel} */ rappel) => rappel.id === element.dataset.sup);
            if (
              rappel &&
              (await Dialogue.confirmer(`Supprimer le rappel « ${esc(rappel.texte)} » ?`, {
                ok: "Supprimer",
                danger: true,
              }))
            )
              this.sauver((/** @type {Rappel[]} */ liste) =>
                liste.splice(
                  liste.findIndex((/** @type {Rappel} */ autreRappel) => autreRappel.id === rappel.id),
                  1
                )
              );
          })
      );
      // un nouveau rappel commence aujourd'hui, à l'heure du prochain quart d'heure
      conteneur.querySelectorAll("[data-nouvelle-note-ou-alarme]").forEach(
        (/** @type {HTMLElement} */ element) =>
          (element.onclick = () => {
            const type = /** @type {string} */ (element.dataset.nouvelleNoteOuAlarme),
              instant = maintenant(),
              quart = Math.ceil((instant.getHours() * 60 + instant.getMinutes() + 1) / 15) * 15;
            this.edition = {
              type,
              texte: "",
              quand: "date",
              date: texteDeLaDate(instant),
              sonId: "carillon",
              jours: [instant.getDay()].filter(j => j >= 1 && j <= 5),
              heure: `${String(Math.floor(quart / 60) % 24).padStart(2, "0")}:${String(quart % 60).padStart(2, "0")}`,
              avance: type === "alarme" ? 5 : 0,
              son: true,
            };
            this.rendre();
          })
      );
      champ("#rappelBoutonTous", conteneur).onclick = () => {
        this.tous = !this.tous;
        this.rendre();
      };
    },
    /* le formulaire d'alarme ne propose plus « note » : les notes ont leur onglet */
    formulaire() {
      if (this.edition?.type === "note")
        return /** @type {OngletDesNotes} */ (this.ongletNotes).editeur(/** @type {HTMLElement} */ (this.corps));
      this.formulaireAlarme();
      const segment = this.corps?.querySelector(".formulaireRappel [data-type-rappel]")?.closest(".boutonsSegmentes");
      if (segment && this.edition?.type === "alarme") segment.remove();
    },
    /** Dessine le formulaire d'une alarme (ou d'une note) et branche ses boutons. */
    formulaireAlarme() {
      const conteneur = /** @type {HTMLElement} */ (this.corps),
        x = /** @type {BrouillonDeRappel} */ (this.edition),
        estAlarme = x.type === "alarme",
        nouveau = !x.id;
      conteneur.innerHTML = html`${this.htmlFormulaire(x, estAlarme, nouveau)}`;
      const lire = () => this.lireFormulaire(conteneur, x);
      this.brancherJourEtSon(conteneur, x, lire);
      this.brancherChoix(conteneur, x, lire);
      this.brancherEnregistrer(conteneur, x, lire);
      setTimeout(() => {
        if (nouveau) $("#champTexteRappel", conteneur)?.focus();
      }, 30);
    },
    /* le formulaire d'une alarme (ou d'une note ancienne) : texte, quand, heure, son */
    htmlFormulaire(x, estAlarme, nouveau) {
      let enTete = "Modifier le rappel";
      if (nouveau) enTete = estAlarme ? "Nouvelle alarme" : "Nouvelle note";
      const boutonAlarme = html`<button class="btn${estAlarme ? " on" : ""}" data-type-rappel="alarme">${svg("cloche", "iconeSvg iconeDansTexte")}Alarme</button>`;
      const boutonNote = html`<button class="btn${estAlarme ? "" : " on"}" data-type-rappel="note">${svg("notes", "iconeSvg iconeDansTexte")}Note à ne pas oublier</button>`;
      const typeDeRappel = html`${boutonAlarme}${boutonNote}`;
      const exemple = estAlarme
        ? "Ex. : départ piscine, rendez-vous avec les parents de…"
        : "Ex. : rapporter les autorisations de sortie";
      const champTexte = html`<input type="text" id="champTexteRappel" maxlength="120" value="${x.texte}" placeholder="${exemple}">`;
      const quand = (/** @type {[string, string]} */ [cle, libelle]) =>
        html`<button class="btn${x.quand === cle ? " on" : ""}" data-quand="${cle}">${libelle}</button>`;
      const supprimer = nouveau
        ? ""
        : html`<button class="btn danger" id="boutonSupprimerRappel">Supprimer</button><span style="flex:1"></span>`;
      return html`<div class="panneauEnColonne formulaireRappel">
      <h4>${enTete}</h4>
      <div class="boutonsSegmentes">${typeDeRappel}</div>
      <label>${estAlarme ? "Pour quoi ?" : "Quoi ?"}${champTexte}</label>
      <div class="boutonsSegmentes">${QUAND_REVIENT.map(quand)}</div>
      ${x.quand === "date" ? this.formulaireJourHtml(x, estAlarme) : ""}
      ${x.quand === "semaine" ? joursDeLaSemaineHtml(x) : ""}
      ${estAlarme ? this.formulaireHeureEtSonHtml(x) : noteEnJauneHtml(x)}
      <div class="boutonsDialogue">${supprimer}${ANNULER_ENREGISTRER_RAPPEL}</div></div>`;
    },
    /* formulaire, « Un jour précis » : la date, les raccourcis (aujourd'hui, demain…), et pour une note « la garder en jaune » */
    formulaireJourHtml(x, estAlarme) {
      const jour = x.date || texteDeLaDate(maintenant());
      const raccourci = (/** @type {[string, string]} */ [libelle, valeur]) =>
        html`<button class="btn mini${jour === valeur ? " on" : ""}" data-jour-rapide="${valeur}">${libelle}</button>`;
      const coche = x.garder === false ? "" : html` checked`;
      const garder = estAlarme
        ? ""
        : html`<label class="caseACocher"><input type="checkbox" id="rappelGarderJaune"${coche}> si elle n'est pas cochée ce jour-là, la garder en jaune les jours suivants</label>`;
      return html`<div class="rappelJour"><label>Le <input type="date" id="rappelDate" value="${jour}"></label>
        <span class="boutonsSegmentes">${this.raccourcis().map(raccourci)}</span><span class="small" id="rappelJourTexte">${dateTexte(dateDuTexte(jour))}</span></div>
        ${garder}`;
    },
    /* formulaire d'une alarme : l'heure, l'avance, le son (choisir, écouter, importer le sien) */
    formulaireHeureEtSonHtml(x) {
      const avance = (/** @type {[number, string]} */ [valeur, libelle]) =>
        html`<option value="${valeur}"${(x.avance || 0) === valeur && html` selected`}>${libelle}</option>`;
      const son = (/** @type {[string, string]} */ [valeur, libelle]) =>
        html`<option value="${valeur}"${(x.sonId || "carillon") === valeur && html` selected`}>${libelle}</option>`;
      const ecouter = html`<button class="btn mini" id="rappelEcouterSonnerie" title="Écouter le son choisi">${svg("lectureMedia")} écouter</button>`;
      const importer = html`<button class="btn mini" id="rappelImporterSonnerie" title="Ajouter votre propre son (mp3, wav…)">${svg("importer", "iconeSvg iconeDansTexte")}Mon son…</button>`;
      const boutonsDuSon = html`${ecouter}${importer}<input type="file" id="rappelChampFichierSonnerie" accept="audio/*,.mp3,.wav,.ogg,.m4a" hidden>`;
      return html`<div class="rappelHeure"><label>À <input type="time" id="champHeureRappel" value="${x.heure}"></label>
        <label>Prévenir <select id="choixAvanceRappel">${RP_AVANCE.map(avance)}</select></label>
        <label class="caseACocher"><input type="checkbox" id="caseSonnerieRappel"${!!x.son && html` checked`}> avec un son, en continu jusqu'à « C'est noté »</label></div>
        <div class="rappelHeure"><label>Son <select id="rappelSonnerieChoisie">${Sonnerie.liste().map(son)}</select></label>
        ${boutonsDuSon}</div>`;
    },
    /* recopie le formulaire dans le rappel en cours d'édition */
    lireFormulaire(conteneur, x) {
      x.texte = champ("#champTexteRappel", conteneur).value;
      if ($("#rappelDate", conteneur)) x.date = champ("#rappelDate", conteneur).value;
      if (x.quand === "semaine")
        x.jours = /** @type {HTMLInputElement[]} */ ([...conteneur.querySelectorAll("[data-jour-semaine]")])
          .filter(i => i.checked)
          .map(i => Number(i.dataset.jourSemaine));
      if ($("#champHeureRappel", conteneur)) {
        x.heure = champ("#champHeureRappel", conteneur).value;
        x.avance = +champ("#choixAvanceRappel", conteneur).value;
        x.son = champ("#caseSonnerieRappel", conteneur).checked;
        x.sonId = champ("#rappelSonnerieChoisie", conteneur).value;
      }
      if ($("#rappelGarderJaune", conteneur)) x.garder = champ("#rappelGarderJaune", conteneur).checked;
    },
    /* choix du jour (raccourcis, date) et du son (importer un son) */
    brancherJourEtSon(conteneur, x, lire) {
      conteneur.querySelectorAll("[data-jour-rapide]").forEach(
        (/** @type {HTMLElement} */ bouton) =>
          (bouton.onclick = () => {
            lire();
            x.date = bouton.dataset.jourRapide;
            this.formulaire();
          })
      );
      $("#rappelDate", conteneur)?.addEventListener("change", evenement => {
        x.date = /** @type {HTMLInputElement} */ (evenement.target).value;
        const titre = $("#rappelJourTexte", conteneur);
        if (titre && x.date) titre.textContent = dateTexte(dateDuTexte(x.date));
        conteneur
          .querySelectorAll("[data-jour-rapide]")
          .forEach((/** @type {HTMLElement} */ element) =>
            element.classList.toggle("on", element.dataset.jourRapide === x.date)
          );
      });
      $("#rappelImporterSonnerie", conteneur)?.addEventListener("click", () =>
        champ("#rappelChampFichierSonnerie", conteneur).click()
      );
      $("#rappelChampFichierSonnerie", conteneur)?.addEventListener("change", async evenement => {
        const fichier = /** @type {HTMLInputElement} */ (evenement.target).files?.[0];
        if (!fichier) return;
        lire();
        const id = await Sonnerie.importer(fichier);
        if (id) {
          x.sonId = id;
          x.son = true;
          this.formulaire();
          Sonnerie.essai(id);
        }
      });
    },
    /* Entrée valide ; type, quand, écoute, Annuler, Supprimer */
    brancherChoix(conteneur, x, lire) {
      // Entrée dans un champ de texte valide le formulaire
      /** @type {HTMLElement} */ (conteneur.querySelector(".formulaireRappel")).addEventListener(
        "keydown",
        evenement => {
          evenement.stopPropagation();
          const cible = /** @type {HTMLInputElement} */ (evenement.target);
          if (evenement.key === "Enter" && cible.tagName === "INPUT" && cible.type === "text")
            champ("#boutonEnregistrerRappel", conteneur).click();
        }
      );
      // changer de type ou de moment : on relit d'abord ce qui est saisi (lire), puis on redessine le formulaire
      conteneur.querySelectorAll("[data-type-rappel]").forEach(
        (/** @type {HTMLElement} */ bouton) =>
          (bouton.onclick = () => {
            lire();
            x.type = /** @type {string} */ (bouton.dataset.typeRappel);
            if (x.type === "note" && x.quand === "date") x.date = texteDeLaDate(maintenant());
            this.formulaire();
          })
      );
      conteneur.querySelectorAll("[data-quand]").forEach(
        (/** @type {HTMLElement} */ bouton) =>
          (bouton.onclick = () => {
            lire();
            x.quand = bouton.dataset.quand;
            this.formulaire();
          })
      );
      $("#rappelEcouterSonnerie", conteneur)?.addEventListener("click", () =>
        Sonnerie.essai(champ("#rappelSonnerieChoisie", conteneur).value)
      );
      champ("#boutonAnnulerRappel", conteneur).onclick = () => {
        this.edition = null;
        this.rendre();
      };
      // supprimer depuis le formulaire : confirmation, puis retour à la liste
      $("#boutonSupprimerRappel", conteneur)?.addEventListener("click", async () => {
        if (await Dialogue.confirmer(`Supprimer le rappel « ${esc(x.texte)} » ?`, { ok: "Supprimer", danger: true })) {
          this.edition = null;
          this.sauver((/** @type {Rappel[]} */ liste) =>
            liste.splice(
              liste.findIndex((/** @type {Rappel} */ rappel) => rappel.id === x.id),
              1
            )
          );
        }
      });
    },
    /* Enregistrer : contrôle, construit le rappel, le range */
    brancherEnregistrer(conteneur, x, lire) {
      champ("#boutonEnregistrerRappel", conteneur).onclick = () => {
        lire();
        x.texte = /** @type {string} */ (x.texte).trim();
        const erreur = erreurDuFormulaire(x);
        if (erreur) return toast(erreur, "warn");
        const rappel = rappelDuFormulaire(x);
        const avant = this.liste().find((/** @type {Rappel} */ rappel) => rappel.id === x.id);
        if (x.type === "alarme" && avant?.vu && avant.heure === x.heure && avant.avance === x.avance)
          rappel.vu = avant.vu;
        if (x.quand !== "date" && x.id && x.date) rappel.date = x.date;
        this.edition = null;
        this.sauver((/** @type {Rappel[]} */ liste) => {
          const i = liste.findIndex((/** @type {Rappel} */ autreRappel) => autreRappel.id === rappel.id);
          if (i >= 0) liste[i] = rappel;
          else liste.push(rappel);
        });
        toast(`${x.type === "alarme" ? "Alarme" : "Note"} enregistrée : ${esc(rappel.texte)}.`);
      };
    },
  })
);
