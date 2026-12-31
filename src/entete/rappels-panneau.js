/* Rappels, le panneau : les deux onglets (Alarmes, Notes), la liste du jour, tous les rappels et les sons des alarmes.
   Couche : fonctions (entete/). Partie de Rappels (rappels.js), ajoutée par Rappels.declarerPartie ; emploie le socle,
     calendrier/calendrier.js et rappels-sonnerie.js. L'onglet Notes (notes.js) s'inscrit dans Rappels.ongletNotes.
   Données : lit Store « rappels » par Rappels.liste ; l'onglet retenu s'écrit par Rappels.retenirOnglet.
   Accroches : aucune.
   Pourquoi ainsi : Rappels tient en plusieurs fichiers pour rester lisible ; ses membres s'appellent par « Rappels.nom »
     ou « this » depuis le panneau, jamais par une importation de ce module (il se charge après rappels.js). */
import { Calendrier } from "../calendrier/calendrier.js";
import { svg } from "../coeur/icones.js";
import { $, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { dateTexte, maintenant } from "../coeur/temps.js";
import { Rappels, Sonnerie } from "./rappels.js";

/** @typedef {import("./rappels.js").Rappel} Rappel */
/** @typedef {import("./rappels.js").Entree} Entree */
/** @typedef {import("./rappels.js").OngletDesNotes} OngletDesNotes */

/** Vrai quand l'enseignant tape dans un champ du panneau : la boucle de chaque minute ne redessine pas sous ses doigts.
 *  @param {HTMLElement} conteneur @returns {boolean} */
function enTrainDeSaisir(conteneur) {
  const actif = /** @type {HTMLInputElement} */ (document.activeElement); // un champ, ou n'importe quel élément
  if (!conteneur.contains(actif)) return false;
  if (actif.tagName === "TEXTAREA" || actif.tagName === "SELECT") return true;
  return actif.tagName === "INPUT" && !["checkbox", "radio", "button", "range"].includes(actif.type);
}
/** L'état d'une alarme dans la liste du jour : « C'est noté » si elle sonne, noté, reporté, ou à venir.
 *  @param {Rappel} x @param {string} e @returns {string} */
function etatDeLAlarmeHtml(x, e) {
  if (e === "sonne") return html`<button class="btn actionPrincipale" data-rappel-vu="${x.id}">C'est noté</button>`;
  if (e === "vu") return html`<span class="rappelNoteConfirmee">${svg("coche", "iconeSvg iconeDansTexte")}noté</span>`;
  if (e === "attente") return html`<span class="small">reporté</span>`;
  return html`<span class="small">à venir</span>`;
}
/* formulaire : ce qui manque pour enregistrer (texte, date, jours, heure), ou rien */

/** Les membres que cette partie ajoute à Rappels : le panneau, ses deux onglets et la liste des alarmes. corps : la
 *  zone de la fenêtre où l'on dessine ; voirSons : la section « Sons des alarmes » est dépliée.
 *  @typedef {{corps?: ?HTMLElement, voirSons?: boolean, ouvrir: () => void, choisirOnglet: (onglet: string) => void,
 *    ouvrirPanneau: () => void, rendre: (force?: boolean) => void,
 *    ongletsHtml: (nombreAlarmes: number, nombreNotes: number, jaune: boolean) => string, rendreAlarmes: () => void,
 *    htmlAlarmes: () => string, ligneDuJourHtml: (entree: Entree) => string, tousLesRappelsHtml: (tout: Rappel[]) => string,
 *    sonsDesAlarmesHtml: () => string}} MembresDuPanneauDesRappels */

Rappels.declarerPartie(
  /** @satisfies {MembresDuPanneauDesRappels & ThisType<import("./rappels.js").MembresDesRappels>} */ ({
    /* ---------- le panneau ---------- */
    /* la cloche jaune (une note) ouvre l'onglet Notes ; rouge (une alarme) : Alarmes */
    ouvrir() {
      const entrees = this.aujourdhui();
      if (entrees.some((/** @type {Entree} */ entree) => entree.e === "sonne")) this.onglet = "alarmes";
      else if (entrees.some((/** @type {Entree} */ entree) => entree.x.type === "note" && entree.e === "actif"))
        this.onglet = "notes";
      return this.ouvrirPanneau();
    },
    /** Change d'onglet du panneau, le retient dans les préférences et redessine. */
    choisirOnglet(onglet) {
      this.onglet = onglet;
      this.retenirOnglet(onglet);
      this.edition = null;
      this.rendre(true);
    },
    /** Ouvre ou ferme le panneau des rappels (onglet retenu ou courant). */
    ouvrirPanneau() {
      Panneaux.basculer("rappels", { titre: "Rappels", icone: "cloche", largeur: 42, h: 50 }, conteneur => {
        this.corps = conteneur;
        this.edition = null;
        this.tous = false;
        this.rendre();
      });
    },
    /* deux onglets : Notes (notes.js), ou Alarmes (le panneau d'origine, sans les notes) */
    rendre(force) {
      const conteneur = this.corps;
      if (!conteneur?.isConnected) return;
      /* la boucle de chaque minute ne redessine pas sous les doigts */
      if (!force && enTrainDeSaisir(conteneur)) return;
      if (this.edition?.type === "note") return /** @type {OngletDesNotes} */ (this.ongletNotes).editeur(conteneur);
      const notesOk = this.notesPermises();
      if (!notesOk) this.onglet = "alarmes";
      if (this.edition) return this.formulaire();
      const nombreAlarmes = this.aujourdhui().filter(
          (/** @type {Entree} */ entree) =>
            entree.x.type === "alarme" && ["sonne", "avenir", "attente"].includes(entree.e)
        ).length,
        nombreNotes = /** @type {OngletDesNotes} */ (this.ongletNotes)
          .notes()
          .filter((/** @type {Rappel} */ note) => !note.archive).length,
        jaune = this.aujourdhui().some(
          (/** @type {Entree} */ entree) => entree.x.type === "note" && entree.e === "actif"
        );
      const onglet = notesOk ? this.ongletsHtml(nombreAlarmes, nombreNotes, jaune) : html``;
      if (this.onglet === "notes" && notesOk) {
        conteneur.innerHTML = html`<div class="panneauEnColonne panneauNotes">${onglet}${/** @type {OngletDesNotes} */ (this.ongletNotes).html()}</div>`;
        /** @type {OngletDesNotes} */ (this.ongletNotes).brancher(conteneur);
        /** @type {NodeListOf<HTMLInputElement>} */ (conteneur.querySelectorAll("[data-cocher]")).forEach(
          i => (i.onchange = () => this.cocher(i.dataset.cocher, i.checked))
        );
      } else {
        this._alarmesSeules = true;
        try {
          this.rendreAlarmes();
        } finally {
          this._alarmesSeules = false;
        }
        $(".panneauEnColonne", conteneur)?.insertAdjacentHTML("afterbegin", html`${onglet}`);
        const aide = $(".panneauEnColonne > p.small:last-child", conteneur);
        if (aide)
          aide.textContent =
            "Gris : rien à signaler · jaune : une note à ne pas oublier (onglet Notes) · rouge clignotant : une alarme.";
      }
      conteneur
        .querySelectorAll("[data-onglet-rappels]")
        .forEach(
          (/** @type {HTMLElement} */ element) =>
            (element.onclick = () => this.choisirOnglet(/** @type {string} */ (element.dataset.ongletRappels)))
        );
    },
    /* les deux onglets du panneau, chacun avec son nombre (la pastille des notes est jaune s'il en reste une à faire) */
    ongletsHtml(nombreAlarmes, nombreNotes, jaune) {
      // un bouton d'onglet : son pictogramme, son nom et sa pastille de nombre
      const onglet = (
        /** @type {string} */ cle,
        /** @type {string} */ icone,
        /** @type {string} */ nomOnglet,
        /** @type {string} */ pastille
      ) => {
        const debut = html`<button class="btn${this.onglet === cle ? " on" : ""}" data-onglet-rappels="${cle}" role="tab" aria-selected="${this.onglet === cle}">`;
        return html`${debut}${svg(icone, "iconeSvg iconeDansTexte")}${nomOnglet}${pastille}</button>`;
      };
      const pastilleAlarmes = nombreAlarmes ? html` <i class="pastilleNombreNotes">${nombreAlarmes}</i>` : "",
        classeNotes = jaune ? "pastilleNombreNotes jaune" : "pastilleNombreNotes",
        pastilleNotes = nombreNotes ? html` <i class="${classeNotes}">${nombreNotes}</i>` : "";
      return html`<div class="boutonsSegmentes rappelOnglets" role="tablist">${onglet("alarmes", "cloche", "Alarmes", pastilleAlarmes)}
      ${onglet("notes", "notes", "Notes", pastilleNotes)}</div>`;
    },
    /** Dessine l'onglet Alarmes dans le panneau (ou le formulaire en cours). */
    rendreAlarmes() {
      const conteneur = this.corps;
      if (!conteneur?.isConnected) return;
      if (this.edition) return this.formulaire();
      conteneur.innerHTML = html`${this.htmlAlarmes()}`;
      this.brancherSons(conteneur);
      this.brancherAlarmes(conteneur);
    },
    /* l'onglet Alarmes : le jour, les rappels, la liste complète et les sons */
    htmlAlarmes() {
      const instant = maintenant(),
        entrees = this.aujourdhui(),
        tags = Calendrier.estEcole(instant) || Calendrier.tags(instant).length ? Calendrier.tags(instant) : [];
      const tout = this.liste().filter(
        (/** @type {Rappel} */ rappel) => rappel.type === "alarme" || this.notesVisibles()
      );
      const calendrier = tags.length
        ? html`<div class="rappelCalendrier"><span class="small">Au calendrier :</span> ${tags.map(etiquette => Calendrier.tagHtml(etiquette))}</div>`
        : "";
      const nouvelleNote = this.notesVisibles()
        ? html`<button class="btn" data-nouvelle-note-ou-alarme="note">${svg("notes", "iconeSvg iconeDansTexte")}Nouvelle note</button>`
        : "";
      const nouvelleAlarme = html`<button class="btn actionPrincipale" data-nouvelle-note-ou-alarme="alarme">${svg("cloche", "iconeSvg iconeDansTexte")}Nouvelle alarme</button>`;
      const fleche = (/** @type {boolean | undefined} */ ouvert) =>
        svg(ouvert ? "bas" : "suivant", "iconeSvg iconeDansTexte");
      return html`<div class="panneauEnColonne">
      <h4>Aujourd'hui <span class="small">${dateTexte(instant)}</span></h4>
      <div class="rappelListe">${entrees.length ? entrees.map((/** @type {Entree} */ entree) => this.ligneDuJourHtml(entree)) : html`<p class="small">Rien de prévu aujourd'hui.</p>`}</div>
      ${calendrier}
      <div class="boutonsNouveauRappel">${nouvelleAlarme}${nouvelleNote}</div>
      <button class="rappelTousListe" id="rappelBoutonTous">${fleche(this.tous)}Tous les rappels (${tout.length})</button>
      ${this.tous ? this.tousLesRappelsHtml(tout) : ""}
      <button class="rappelTousListe" id="rappelBoutonSons">${fleche(this.voirSons)}Sons des alarmes</button>
      ${this.voirSons ? this.sonsDesAlarmesHtml() : ""}
      <p class="small">Gris : rien à signaler · jaune : une note à ne pas oublier · rouge clignotant : une alarme.</p></div>`;
    },
    /* une ligne de la liste du jour : une note à cocher, ou une alarme avec son état et ses boutons */
    ligneDuJourHtml({ x, e }) {
      const modifier = html`<button class="btn mini" data-modifier="${x.id}" title="Modifier">${svg("crayonEdit")}</button>`;
      if (x.type === "note") {
        const faite = e === "fait";
        const caseACocher = html`<input type="checkbox" data-cocher="${x.id}"${faite && html` checked`}>`;
        return html`<label class="ligneRappel note${faite ? " fait" : ""}">${caseACocher}<span class="texteRappel">${x.texte}</span>${modifier}</label>`;
      }
      const avance = x.avance ? html` <span class="small">(${x.avance} min avant)</span>` : "";
      return html`<div class="ligneRappel alarme ${e}"><span class="heureRappel">${this.heure(x.heure)}</span><span class="texteRappel">${x.texte}${avance}</span>
          ${etatDeLAlarmeHtml(x, e)}${modifier}</div>`;
    },
    /* la liste dépliée de tous les rappels : texte, quand il revient, modifier, supprimer */
    tousLesRappelsHtml(tout) {
      // une ligne par rappel : son icône, son texte et quand il revient, puis modifier et supprimer
      const ligne = (/** @type {Rappel} */ rappel) => {
        const modifier = html`<button class="btn mini" data-modifier="${rappel.id}" title="Modifier">${svg("crayonEdit")}</button>`;
        const supprimer = html`<button class="btn mini" data-sup="${rappel.id}" title="Supprimer">${svg("fermer")}</button>`;
        const texteHtml = html`${rappel.texte}<br><span class="small">${this.resume(rappel)}</span>`;
        return html`<div class="ligneRappel ligneTousRappels"><span>${svg(rappel.type === "alarme" ? "cloche" : "notes")}</span><span class="texteRappel">${texteHtml}</span>
        ${modifier}${supprimer}</div>`;
      };
      return html`<div class="rappelListe">${tout.length ? tout.map(ligne) : html`<p class="small">Aucun rappel.</p>`}</div>`;
    },
    /* la section dépliée « Sons des alarmes » : volume, un son par ligne (écouter, retirer un son importé), importer */
    sonsDesAlarmesHtml() {
      // une ligne par son : son nom, écouter, et retirer s'il a été importé
      const son = (/** @type {[string, string]} */ [id, nom]) => {
        const retirer = id.startsWith("perso:")
          ? html`<button class="btn mini" data-retirer-son="${id}" title="Retirer ce son">${svg("fermer")}</button>`
          : "";
        const ecouter = html`<button class="btn mini" data-ess="${id}" title="Écouter">${svg("lectureMedia")}</button>`;
        return html`<div class="ligneRappel ligneTousRappels"><span class="texteRappel">${nom}</span>${ecouter}${retirer}</div>`;
      };
      const boutonImporter = html`<button class="btn" id="rappelImporterSonneriePanneau">${svg("importer", "iconeSvg iconeDansTexte")}Ajouter mon son (mp3, wav…)</button>`;
      const importer = html`${boutonImporter}<input type="file" id="rappelChampFichierSonneriePanneau" accept="audio/*,.mp3,.wav,.ogg,.m4a" hidden>`;
      return html`<div class="rappelSonsListe"><label>Volume <input type="range" id="curseurVolumeSonnerie" min="0.1" max="1" step="0.05" value="${Sonnerie.volume()}"></label>
        <div class="rappelListe">${Sonnerie.liste().map(son)}</div>
        ${importer}
        <p class="small">Le son choisi pour une alarme tourne en boucle jusqu'à « C'est noté », « + 5 min » ou le haut-parleur barré.</p></div>`;
    },
  })
);
