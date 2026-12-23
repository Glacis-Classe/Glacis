/* WIDGET NOTES DE L'ACCUEIL, les NOTES : sa taille et sa place, les notes affichées (celles posées sur l'Accueil,
   sinon les épinglées puis les plus récentes ; en remplacement, seulement celles que l'enseignant a posées), l'ancien
   post-it devenu une note, écrire une nouvelle note, en modifier une (tout de suite ou un peu plus tard), la montrer,
   la retirer de l'Accueil, l'ouvrir dans les Rappels.
   Couche : fonctions (journee/), widgets. Membres du widget Notes (WidgetNotes, widgets-classe.js), qui les reprend à
     sa création ; emploie le moteur (widgets.js), les notes, leurs couleurs et les rappels (entete/) et le
     socle.
   Données : lit la section « accueil » des préférences (par Widgets) ; écrit les notes par leur propriétaire (Notes).
   Accroches : aucune.
   Pourquoi ainsi : les notes du widget forment un tout ; à part, elles gardent widgets-classe.js sous les 400 lignes
     de code (décembre 2026). Ses membres restent ceux de WidgetNotes : qui importe widgets-classe.js les a tous,
     comme avant. */

import { $, el } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { COULEURS_NOTES } from "../entete/entete-couleurs.js";
import { Notes } from "../entete/notes.js";
import { Rappels } from "../entete/rappels.js";
import { Widgets } from "./widgets.js";

/** Les couleurs de l'ancien post-it, par nom. @type {Object<string, string>} */
const WG_POSTIT_COUL = {
  jaune: COULEURS_NOTES.jaune,
  rose: COULEURS_NOTES.rose,
  bleu: COULEURS_NOTES.bleu,
  vert: COULEURS_NOTES.vert,
};

/** @typedef {import("../entete/rappels.js").Rappel} Rappel */
/** @typedef {import("./widgets-classe.js").WidgetNotesEntier} WidgetNotesEntier */
/** Les réglages du widget (prefs.accueil.notes) : les notes posées sur l'Accueil. @typedef {{ids: string[]}} ReglageDesNotes */
/** Les notes du widget : les signatures de ses membres (le « this » des parties, sans boucle de types).
 *  @typedef {{taille(): string,
 *    place(tailleWidget?: string): number,
 *    reglage(): Partial<ReglageDesNotes>,
 *    regler(fonction: (reglage: ReglageDesNotes) => void): void,
 *    toutes(): Rappel[],
 *    migrer(): void,
 *    afficheesEnRemplacement(ids: string[], cap: number, par: Map<string, Rappel>): Rappel[],
 *    affichees(): Rappel[],
 *    creer(): HTMLElement,
 *    vider(): void,
 *    modifier(id: string, fonction: (note: Rappel) => void, tout?: boolean): void,
 *    plusTard(id: string, fonction: () => void): void,
 *    nouvelle(): void,
 *    montrer(id: string): void,
 *    retirer(id: string): void,
 *    dansRappels(id: string): void}} MembresDesNotes */
/** Les notes du widget (membres de WidgetNotes) ; « satisfies » donne à « this » le widget entier. */
const NOTES_DE_L_ACCUEIL = /** @type {MembresDesNotes} */ (
  /** @satisfies {MembresDesNotes & ThisType<WidgetNotesEntier>} */ ({
    taille() {
      return Widgets.types.postit._el?.closest(".widgetDeGrille")?.dataset.taille || "petit";
    },
    place(tailleWidget = NOTES_DE_L_ACCUEIL.taille()) {
      return { petit: 1, moyen: 2, grand: 4 }[tailleWidget] || 1;
    },
    reglage() {
      return Prefs.lire().accueil?.notes || {};
    },
    /** Applique une modification aux réglages du post-it. */
    regler(fonction) {
      const reglage = { ids: [], ...this.reglage() };
      fonction(reglage);
      reglage.ids = [...new Set(reglage.ids)].slice(0, 6);
      Widgets.ecrireAccueil({ notes: reglage });
    },
    toutes() {
      return /** @type {Rappel[]} */ (Notes.notes()).filter(note => !note.archive);
    },
    /* l'ancien post-it devient une note (une seule fois) */
    migrer() {
      const prefs = Prefs.lire(),
        postit = prefs.accueil?.postit;
      if (Widgets.restreint() || !postit?.texte?.trim() || postit.migre) return;
      const note = {
        ...Notes.nouvelle(),
        id: "n" + Date.now().toString(36),
        texte: postit.texte,
        couleur: WG_POSTIT_COUL[postit.couleur] || COULEURS_NOTES.jaune,
        cree: new Date().toISOString(),
        modif: new Date().toISOString(),
      };
      Rappels.sauver(/** @param {Rappel[]} liste */ liste => liste.push(note));
      Widgets.ecrireAccueil({
        postit: { ...postit, migre: note.id },
        notes: { ...(Prefs.lire().accueil?.notes || {}), ids: [note.id, ...(Prefs.lire().accueil?.notes?.ids || [])] },
      });
    },
    /* en remplacement : seulement les notes posées sur l'Accueil, ou l'ancien post-it pas encore converti en note */
    afficheesEnRemplacement(ids, cap, par) {
      const postit = Prefs.lire().accueil?.postit;
      if (!ids.length && postit?.texte && !postit.migre)
        return [
          /** @type {Rappel} */ ({
            id: "postit",
            titre: "",
            texte: postit.texte,
            couleur: WG_POSTIT_COUL[postit.couleur] || COULEURS_NOTES.jaune,
          }),
        ];
      return ids.slice(0, cap).map(id => /** @type {Rappel} */ (par.get(id)));
    },
    /* les notes affichées : celles posées sur l'Accueil, puis (sauf en remplacement) les épinglées et les plus récentes */
    affichees() {
      const cap = this.place(),
        liste = this.toutes(),
        par = new Map(liste.map(note => [note.id, note]));
      if (this.brouillon && !par.has(this.brouillon.id)) par.set(this.brouillon.id, this.brouillon);
      let ids = (this.reglage().ids || []).filter(id => par.has(id));
      if (Widgets.restreint()) return this.afficheesEnRemplacement(ids, cap, par);
      const recentes = [...liste].sort(
        (noteA, noteB) =>
          /** @type {number} */ (/** @type {unknown} */ (noteB.epingle)) -
            /** @type {number} */ (/** @type {unknown} */ (noteA.epingle)) ||
          String(noteB.modif || noteB.cree || "").localeCompare(String(noteA.modif || noteA.cree || ""))
      );
      for (const note of recentes) {
        if (ids.length >= cap) break;
        if (!ids.includes(note.id)) ids.push(note.id);
      }
      /* aucune note : une note vide, prête à écrire, comme l'ancien post-it (elle rejoint les Rappels au premier mot) */
      if (!ids.length) {
        this.brouillon ||= { ...Notes.nouvelle(), id: "n" + Date.now().toString(36), couleur: COULEURS_NOTES.jaune };
        par.set(/** @type {Rappel} */ (this.brouillon).id, /** @type {Rappel} */ (this.brouillon));
        ids = [/** @type {Rappel} */ (this.brouillon).id];
      }
      return ids.slice(0, cap).map(id => /** @type {Rappel} */ (par.get(id)));
    },
    /** Crée le widget des notes. */
    creer() {
      const carte = el("div", { class: "card carteDeWidget widgetNotes" });
      carte.addEventListener("focusout", evenement => {
        if (!carte.contains(/** @type {Node} */ (evenement.relatedTarget)))
          setTimeout(() => {
            if (!carte.contains(document.activeElement)) this.maj(true);
          }, 0);
      });
      return carte;
    },
    /* écrire tout de suite ce qui attend (titre, texte, liste) */
    vider() {
      for (const id of Object.keys(this.attentes)) {
        clearTimeout(this.attentes[id].minuterie);
        this.attentes[id].fonction();
      }
      this.attentes = {};
    },
    /* une modification de la note id : le brouillon devient une vraie note dès qu'il a un contenu */
    modifier(id, fonction, tout = false) {
      const nouv = this.brouillon?.id === id && !this.toutes().some(note => note.id === id);
      if (nouv) {
        fonction(/** @type {Rappel} */ (this.brouillon));
        if (!(
          /** @type {Rappel} */ (this.brouillon).titre?.trim() ||
          /** @type {Rappel} */ (this.brouillon).texte?.trim() ||
          /** @type {Rappel} */ (this.brouillon).items?.some(/** @param {{texte?: string}} i */ i => i.texte?.trim())
        ))
          return;
        const note = /** @type {Rappel} */ ({
          ...this.brouillon,
          cree: new Date().toISOString(),
          modif: new Date().toISOString(),
        });
        this.brouillon = null;
        Rappels.sauver(/** @param {Rappel[]} liste */ liste => liste.push(note));
        return;
      }
      Rappels.sauver(
        /** @param {Rappel[]} liste */ liste => {
          const x = liste.find(note => note.id === id);
          if (x) {
            fonction(x);
            x.modif = new Date().toISOString();
          }
        }
      );
      if (tout) this.rendre();
    },
    /** Reporte une note à plus tard. */
    plusTard(id, fonction) {
      clearTimeout(this.attentes[id]?.minuterie);
      this.attentes[id] = {
        fonction,
        minuterie: setTimeout(() => {
          delete this.attentes[id];
          fonction();
        }, 600),
      };
    },
    /** Crée une nouvelle note. */
    nouvelle() {
      if (Widgets.restreint()) return;
      this.vider();
      this.brouillon = { ...Notes.nouvelle(), id: "n" + Date.now().toString(36), couleur: COULEURS_NOTES.jaune };
      this.regler(n => (n.ids = [/** @type {Rappel} */ (this.brouillon).id, ...n.ids]));
      this.rendre();
      $(
        `.notePostit[data-id="${/** @type {Rappel} */ (this.brouillon).id}"] .texteDeNote`,
        /** @type {HTMLElement} */ (Widgets.types.postit._el)
      )?.focus();
    },
    /** Montre une note. */
    montrer(id) {
      this.vider();
      this.regler(n => (n.ids = [id, ...n.ids.filter(idNote => idNote !== id)]));
      this.rendre();
    },
    /** Retire une note. */
    retirer(id) {
      this.vider();
      const aff = this.affichees().map(note => note.id);
      this.regler(n => (n.ids = aff.filter(idNote => idNote !== id)));
      if (this.brouillon?.id === id) this.brouillon = null;
      this.rendre();
    },
    /* ouvrir la note dans Rappels › Notes (son éditeur complet : rappel visuel, épingle, archive…) */
    dansRappels(id) {
      this.vider();
      const x = this.toutes().find(note => note.id === id);
      const panneauRappels = $("#panneau-rappels");
      if (panneauRappels) Panneaux.devant(panneauRappels);
      else Rappels.ouvrirPanneau();
      Rappels.poserOnglet("notes");
      if (x) Rappels.editer(structuredClone(x));
      Rappels.rendre(true);
    },
  })
);

export { NOTES_DE_L_ACCUEIL };
