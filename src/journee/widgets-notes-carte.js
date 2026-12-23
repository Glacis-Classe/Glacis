/* WIDGET NOTES DE L'ACCUEIL, la CARTE : les petits menus (ouvrir une autre note, changer la couleur), une note
   (titre, texte ou liste à cocher), sa barre de boutons, la carte sans note, les gestes de la carte (écrire, cocher,
   épingler, retirer) et son dessin, redessiné seulement si son contenu change.
   Couche : fonctions (journee/), widgets. Membres du widget Notes (WidgetNotes, widgets-classe.js), qui les reprend à
     sa création ; emploie les notes et les rappels (entete/) et le socle.
   Données : aucune qui lui soit propre ; les notes changent par les membres du widget (widgets-notes.js).
   Accroches : aucune.
   Pourquoi ainsi : le dessin du widget forme un tout ; à part, il garde widgets-classe.js sous les 400 lignes de
     code (décembre 2026). Ses membres restent ceux de WidgetNotes : qui importe widgets-classe.js les a tous, comme
     avant. */

import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { NT_COULEURS } from "../entete/notes.js";
import { Rappels } from "../entete/rappels.js";
import { PiecesJointes } from "./pieces-jointes.js";
import { Widgets } from "./widgets.js";

/** Un élément d'une note en liste : sa case à cocher et son texte (en lecture seule si l'Accueil est restreint).
 *  @param {ElementDeListe} item @param {number} indice @param {boolean} restreint */
function elementDeLaListeHtml(item, indice, restreint) {
  const coche = html`<div class="elementDeNote${item.ok ? " ok" : ""}"><input type="checkbox" data-iok="${indice}"${item.ok && html` checked`}${restreint && html` disabled`} aria-label="Fait">`;
  const texte = html`<input type="text" class="texteElementNote champBrut" data-element-liste="${indice}" \
value="${item.texte}" maxlength="200" placeholder="Élément"${restreint && html` readonly`}></div>`;
  return html`${coche}${texte}`;
}

/** @typedef {import("../entete/rappels.js").Rappel} Rappel */
/** @typedef {import("./widgets-classe.js").WidgetNotesEntier} WidgetNotesEntier */
/** Un élément d'une note en liste. @typedef {{texte: string, ok: boolean}} ElementDeListe */
/** La carte du widget : les signatures de ses membres (le « this » des parties, sans boucle de types).
 *  @typedef {{menu(bouton: HTMLElement, contenu: string, brancher: (fenetre: ElementDePage) => void): void,
 *    notesAOuvrirHtml(liste: Rappel[], aff: Set<string>): string,
 *    menuOuvrir(bouton: HTMLElement): void,
 *    menuCouleur(bouton: HTMLElement, id: string): void,
 *    actionsDeLaNoteHtml(): string,
 *    listeDeLaNoteHtml(x: Rappel, restreint: boolean): string,
 *    texteDeLaNoteHtml(x: Rappel, restreint: boolean): string,
 *    carte(x: Rappel, restreint: boolean): string,
 *    barreHtml(): string,
 *    aucuneNoteHtml(restreint: boolean): string,
 *    brancherCarte(zone: HTMLElement, x: Rappel): void,
 *    cleDe(liste: Rappel[], restreint: boolean): string,
 *    maj(force?: boolean): void,
 *    rendre(): void}} MembresDeLaCarteDesNotes */
/** La carte du widget (membres de WidgetNotes) ; « satisfies » donne à « this » le widget entier. */
const CARTE_DES_NOTES = /** @type {MembresDeLaCarteDesNotes} */ (
  /** @satisfies {MembresDeLaCarteDesNotes & ThisType<WidgetNotesEntier>} */ ({
    /* petit menu sous un bouton : choisir une note à ouvrir, ou la couleur d'une note */
    menu(bouton, contenu, brancher) {
      let fenetre = $("#fenetreNotesAccueil");
      if (fenetre?.matches(":popover-open") && fenetre._depuis === bouton) {
        fenetre.hidePopover();
        return;
      }
      if (!fenetre) {
        fenetre = el("div", {
          id: "fenetreNotesAccueil",
          class: "fenetrePiecesJointes fenetreNoteWidget",
          popover: "auto",
        });
        document.body.append(fenetre);
      }
      fenetre._depuis = bouton;
      fenetre.innerHTML = html`${contenu}`;
      brancher(fenetre);
      fenetre.showPopover();
      PiecesJointes.placer(fenetre, bouton);
      fenetre.querySelector("button")?.focus({ preventScroll: true });
    },
    /* le menu « Ouvrir une note » : une ligne par note (épinglée, sur l'Accueil ou dans les Rappels) */
    notesAOuvrirHtml(liste, aff) {
      if (!liste.length) return html`<p class="small menuNotesVide">Aucune note pour l'instant.</p>`;
      /** Une note : sa couleur, son titre, où elle est affichée. @param {Rappel} note */
      const ligne = note => {
        const debut = html`<button type="button" class="choixPieceJointe" data-ouv="${note.id}"><i style="--c:${note.couleur || "var(--rf-papier)"}">`;
        const titre = html`${svg(note.items ? "liste" : "notes")}</i><span><b>${Rappels.libelle(note)}</b>`;
        return html`${debut}${titre}<small>${note.epingle ? "épinglée · " : ""}${aff.has(note.id) ? "sur l'Accueil" : "dans les Rappels"}</small></span></button>`;
      };
      return html`${liste.map(ligne)}`;
    },
    /** Ouvre le menu d'ouverture des notes. */
    menuOuvrir(bouton) {
      const aff = new Set(this.affichees().map(note => note.id)),
        liste = [...this.toutes()].sort(
          (noteA, noteB) =>
            /** @type {number} */ (/** @type {unknown} */ (noteB.epingle)) -
              /** @type {number} */ (/** @type {unknown} */ (noteA.epingle)) ||
            String(noteB.modif || noteB.cree || "").localeCompare(String(noteA.modif || noteA.cree || ""))
        );
      this.menu(
        bouton,
        html`<div class="titreMenuNotes">Ouvrir une note</div>${this.notesAOuvrirHtml(liste, aff)}
      <button type="button" class="choixPieceJointe" data-ouv-nv><i>${svg("ajouter")}</i><span><b>Nouvelle note</b></span></button>\
<button type="button" class="choixPieceJointe" data-ouv-rap><i>${svg("cloche")}</i><span><b>Toutes les notes</b><small>Rappels › Notes</small></span></button>`,
        note => {
          note.querySelectorAll("[data-ouv]").forEach(
            element =>
              (element.onclick = () => {
                note.hidePopover();
                this.montrer(/** @type {string} */ (element.dataset.ouv));
              })
          );
          elementExige("[data-ouv-nv]", note).onclick = () => {
            note.hidePopover();
            this.nouvelle();
          };
          elementExige("[data-ouv-rap]", note).onclick = () => {
            note.hidePopover();
            this.vider();
            const panneauRappels = $("#panneau-rappels");
            if (panneauRappels) Panneaux.devant(panneauRappels);
            else Rappels.ouvrirPanneau();
            Rappels.choisirOnglet("notes");
          };
        }
      );
    },
    /** Ouvre le menu de couleur d'une note. */
    menuCouleur(bouton, id) {
      const x = this.affichees().find(note => note?.id === id);
      this.menu(
        bouton,
        html`<div class="titreMenuNotes">Couleur de la note</div><div class="couleursNote">${NT_COULEURS.map(
          ([choixCouleur, nomCouleur]) =>
            html`<button type="button" class="pastilleCouleurNote${(x?.couleur || "") === choixCouleur ? " on" : ""}" data-couleur-note="${choixCouleur}" \
style="--c:${choixCouleur || "var(--rf-blanc)"}" title="${nomCouleur}" aria-label="${nomCouleur}"></button>`
        )}</div>`,
        note => {
          note.querySelectorAll("[data-couleur-note]").forEach(
            valeur =>
              (valeur.onclick = () => {
                note.hidePopover();
                this.vider();
                this.modifier(id, n => (n.couleur = valeur.dataset.couleurNote), true);
              })
          );
        }
      );
    },
    /* les boutons d'une note : couleur, ouvrir dans les Rappels, retirer de l'Accueil (s'il y a la place pour plusieurs) */
    actionsDeLaNoteHtml() {
      const retirerHtml =
        this.place() > 1
          ? html`<button type="button" class="boutonNote" data-ret title="Retirer de l'Accueil (la note reste dans les Rappels)" aria-label="Retirer de l'Accueil">${svg("fermer")}</button>`
          : "";
      const couleur = html`<span class="actionsNote"><button type="button" class="boutonNote" data-coul title="Couleur" aria-label="Couleur de la note">${svg("palette")}</button>`;
      const rappels = html`<button type="button" class="boutonNote" data-rap title="Ouvrir dans les Rappels (rappel visuel, épingle, archive)" aria-label="Ouvrir dans les Rappels">`;
      return html`${couleur}${rappels}${svg("crayonEdit")}</button>${retirerHtml}</span>`;
    },
    /* une note en liste : ses éléments à cocher */
    listeDeLaNoteHtml(x, restreint) {
      return html`<div class="listeNote">${/** @type {ElementDeListe[]} */ (x.items).map((item, indice) => elementDeLaListeHtml(item, indice, restreint))}</div>`;
    },
    /* une note en texte : sa zone d'écriture */
    texteDeLaNoteHtml(x, restreint) {
      return html`<textarea class="texteNoteAutocollante texteDeNote champBrut" placeholder="Écrire ici…" \
maxlength="2000" aria-label="Texte de la note"${restreint && html` readonly`}>${x.texte || ""}</textarea>`;
    },
    /** Écrit le contenu d'une note en HTML. */
    carte(x, restreint) {
      const liste = Array.isArray(x.items);
      const corps = liste ? this.listeDeLaNoteHtml(x, restreint) : this.texteDeLaNoteHtml(x, restreint);
      return html`<article class="notePostit" data-id="${x.id}" style="--ntc:${x.couleur || "var(--rf-blanc)"}">
      <div class="enteteDeNote"><input type="text" class="titreDeNote champBrut" value="${x.titre || ""}" placeholder="Titre" \
maxlength="120" aria-label="Titre de la note"${restreint && html` readonly`}>
        ${restreint ? "" : this.actionsDeLaNoteHtml()}</div>${corps}</article>`;
    },
    /* la barre des notes : Nouvelle note, Ouvrir une note */
    barreHtml() {
      const plus = svg("ajouter");
      const nouvelle = html`<div class="barreDeNote"><button type="button" class="boutonNote" data-nouvelle-note-ou-alarme title="Nouvelle note" aria-label="Nouvelle note">${plus}</button>`;
      const ouvrir = html`<button type="button" class="boutonNote" data-ouvrir title="Ouvrir une note" aria-label="Ouvrir une note" aria-haspopup="true">${svg("liste")}</button></div>`;
      return html`${nouvelle}${ouvrir}`;
    },
    /* aucune note sur l'Accueil (comment en écrire une, sauf si l'Accueil est restreint) */
    aucuneNoteHtml(restreint) {
      const message = restreint
        ? "Aucune note."
        : "Aucune note : « ＋ » en écrit une ; elle est aussi dans Rappels › Notes.";
      return html`<div class="widgetVide">${svg("notes")}<span>${message}</span></div>`;
    },
    /** Branche les gestes sur une note. */
    brancherCarte(zone, x) {
      const id = x.id,
        titre = /** @type {ElementDePage} */ ($(".titreDeNote", zone)),
        texteNote = $(".texteDeNote", zone);
      const garderTi = () => this.modifier(id, n => (n.titre = titre.value)),
        garderTx = () => texteNote && this.modifier(id, n => (n.texte = texteNote.value));
      titre.addEventListener("input", () => this.plusTard(id + "t", garderTi));
      titre.addEventListener("keydown", evenement => {
        evenement.stopPropagation();
        if (evenement.key === "Enter") {
          evenement.preventDefault();
          (texteNote || $("[data-element-liste]", zone))?.focus();
        }
      });
      if (texteNote) {
        texteNote.addEventListener("input", () => this.plusTard(id + "x", garderTx));
        texteNote.addEventListener("keydown", evenement => evenement.stopPropagation());
      }
      zone.querySelectorAll("input[type=text],textarea").forEach(i => i.addEventListener("blur", () => this.vider()));
      $("[data-coul]", zone)?.addEventListener("click", evenement =>
        this.menuCouleur(/** @type {HTMLElement} */ (evenement.currentTarget), id)
      );
      $("[data-rap]", zone)?.addEventListener("click", () => this.dansRappels(id));
      $("[data-ret]", zone)?.addEventListener("click", () => this.retirer(id));
      /* liste à cocher : cocher, écrire, Entrée ajoute un élément, Retour arrière sur un élément vide le retire */
      const items = () =>
        [...zone.querySelectorAll("[data-element-liste]")].map(i => ({
          texte: i.value,
          ok: /** @type {HTMLInputElement} */ (zone.querySelector(`[data-iok="${i.dataset.elementListe}"]`)).checked,
        }));
      zone.querySelectorAll("[data-iok]").forEach(
        cible =>
          (cible.onchange = () => {
            this.vider();
            this.modifier(id, n => (n.items = items()), true);
          })
      );
      zone.querySelectorAll("[data-element-liste]").forEach(i => {
        i.addEventListener("input", () => this.plusTard(id + "i", () => this.modifier(id, n => (n.items = items()))));
        i.addEventListener("keydown", evenement => {
          evenement.stopPropagation();
          const k = +(/** @type {string} */ (i.dataset.elementListe));
          if (evenement.key === "Enter") {
            evenement.preventDefault();
            this.vider();
            const liste = items();
            liste.splice(k + 1, 0, { texte: "", ok: false });
            this.modifier(id, n => (n.items = liste), true);
            $(
              `.notePostit[data-id="${id}"] [data-element-liste="${k + 1}"]`,
              /** @type {HTMLElement} */ (Widgets.types.postit._el)
            )?.focus();
          } else if (
            evenement.key === "Backspace" &&
            !i.value &&
            zone.querySelectorAll("[data-element-liste]").length > 1
          ) {
            evenement.preventDefault();
            this.vider();
            const liste = items();
            liste.splice(k, 1);
            this.modifier(id, n => (n.items = liste), true);
            $(
              `.notePostit[data-id="${id}"] [data-element-liste="${Math.max(0, k - 1)}"]`,
              /** @type {HTMLElement} */ (Widgets.types.postit._el)
            )?.focus();
          }
        });
      });
    },
    /** Empreinte des notes affichées : change dès qu'une note, la taille ou le mode restreint change. */
    cleDe(liste, restreint) {
      return JSON.stringify([
        this.taille(),
        restreint,
        liste.map(note => [note.id, note.titre, note.texte, note.items, note.couleur]),
      ]);
    },
    /* rafraîchissement de l'Accueil (et son dessin) : jamais sous les doigts ; seulement si une note a changé */
    maj(force) {
      const carte = Widgets.types.postit._el;
      if (!carte?.isConnected) return;
      if (
        carte.contains(document.activeElement) &&
        /** @type {Element} */ (document.activeElement).matches("input,textarea")
      )
        return;
      this.migrer();
      if (!force && this.cleDe(this.affichees(), Widgets.restreint()) === this.cle) return;
      this.rendre();
    },
    /** Dessine les notes affichées. */
    rendre() {
      const carte = Widgets.types.postit._el;
      if (!carte?.isConnected) return;
      const restreint = Widgets.restreint(),
        liste = this.affichees();
      this.cle = this.cleDe(liste, restreint);
      carte.classList.toggle("lecture", restreint);
      carte.dataset.nombreNotes = /** @type {string} */ (/** @type {unknown} */ (liste.length)); // le navigateur l'écrit en texte
      carte.innerHTML = html`${restreint ? "" : this.barreHtml()}
      ${liste.length ? html`<div class="grilleDeNotes">${liste.map(note => this.carte(note, restreint))}</div>` : this.aucuneNoteHtml(restreint)}`;
      $("[data-nouvelle-note-ou-alarme]", carte)?.addEventListener("click", () => this.nouvelle());
      $("[data-ouvrir]", carte)?.addEventListener("click", evenement =>
        this.menuOuvrir(/** @type {HTMLElement} */ (evenement.currentTarget))
      );
      carte.querySelectorAll(".notePostit").forEach(zone => {
        const x = liste.find(note => note.id === zone.dataset.id);
        if (x && !restreint) this.brancherCarte(zone, x);
      });
    },
  })
);

export { CARTE_DES_NOTES };
