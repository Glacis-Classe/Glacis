/* Notes, l'éditeur d'une note : le formulaire (titre, texte ou liste à cocher, couleur, épingle, rappel visuel), sa
   relecture, ses branchements et l'enregistrement (partie de Notes).
   Couche : fonctions (entete/). Emploie notes.js (Notes, auquel ce fichier ajoute des membres, et NT_COULEURS), rappels.js
     (Rappels : édition, sauvegarde) et le socle (dialogue de confirmation, messages, page).
   Données : aucune qui lui soit propre ; l'enregistrement passe par Rappels.sauver (reglages/rappels.json).
   Accroches : aucune ; Notes.editeur est appelé par la grille de cartes (notes.js).
   Pourquoi ainsi : Notes tient en deux fichiers pour rester lisible ; ses membres s'appellent par « this », jamais par une
     importation de ce module (il se charge après notes.js). */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, esc, html } from "../coeur/page.js";
import { couleurDeCharte } from "../coeur/palette.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { Notes, NT_COULEURS } from "./notes.js";
import { Rappels, RP_JOURS } from "./rappels.js";

/** @typedef {import("./rappels.js").Rappel} Rappel
 *  @typedef {import("./rappels.js").ElementDeListe} ElementDeListe */
/** La note en cours d'édition (le brouillon `x`, relu du formulaire avant chaque changement).
 *  @typedef {import("./rappels.js").BrouillonDeRappel} Note */
/** Une note dont le contenu est une liste à cocher. @typedef {Note & {items: ElementDeListe[]}} NoteEnListe */
/** Un champ du formulaire (présent par construction de la page de l'éditeur). @param {string} selecteur @param {ParentNode} racine @returns {HTMLInputElement} */
const champ = (selecteur, racine) => /** @type {HTMLInputElement} */ (racine.querySelector(selecteur));
/** Les champs du formulaire qui répondent au sélecteur. @param {string} selecteur @param {ParentNode} racine @returns {HTMLInputElement[]} */
const champs = (selecteur, racine) => /** @type {HTMLInputElement[]} */ ([...racine.querySelectorAll(selecteur)]);
/** @typedef {(modification?: () => unknown, focus?: string) => void} Refaire */

/* l'éditeur : les trois façons de revenir d'un rappel visuel */
const QUAND_DU_RAPPEL = [
  ["date", "Un jour précis"],
  ["semaine", "Chaque semaine"],
  ["classe", "Chaque jour de classe"],
];
/* l'éditeur d'une liste à cocher : une ligne par élément (case, texte, retirer), puis « ＋ Élément » */
/** @param {NoteEnListe} x */
function elementsDeLaListeHtml(x) {
  /* un élément : case, texte, retirer */
  const element = (/** @type {ElementDeListe} */ item, /** @type {number} */ indice) => {
    const caseACocher = html`<div class="noteLigneACocher"><input type="checkbox" data-iok="${indice}"${item.ok && html` checked`}>`;
    const texte = html`<input type="text" data-element-liste="${indice}" value="${item.texte}" placeholder="Élément de la liste" maxlength="200">`;
    return html`${caseACocher}${texte}<button class="btn mini" data-isup="${indice}" title="Retirer">${svg("fermer")}</button></div>`;
  };
  return html`<div class="listeElementsNote">${x.items.map(element)}
          <button class="btn mini" id="noteAjouterElement">＋ Élément</button></div>`;
}
/* l'éditeur : une pastille par couleur de note */
/** @param {Note} x */
function couleursHtml(x) {
  const pastille = (/** @type {string[]} */ [teinte, nomCouleur]) => {
    const debut = html`<button class="pastilleCouleurNote${(x.couleur || "") === teinte ? " on" : ""}" data-coul="${teinte}" `;
    return html`${debut}style="--c:${teinte || couleurDeCharte("blanc")}" title="${nomCouleur}" aria-label="${nomCouleur}"></button>`;
  };
  return html`<span class="noteCouleurs" role="group" aria-label="Couleur">${NT_COULEURS.map(pastille)}</span>`;
}
/* l'éditeur, « Un jour précis » : la date, les raccourcis (aujourd'hui, demain…), « rester en jaune » */
/** @param {Note} x */
function jourPrecisHtml(x) {
  const jour = x.date || texteDeLaDate(maintenant());
  const raccourci = (/** @type {string[]} */ [libelle, valeur]) =>
    html`<button class="btn mini${jour === valeur ? " on" : ""}" data-jour-rapide="${valeur}">${libelle}</button>`;
  const coche = x.garder === false ? "" : html` checked`;
  return html`<div class="rappelJour"><label>Le <input type="date" id="rappelDate" value="${jour}"></label>
          <span class="boutonsSegmentes">${Rappels.raccourcis().map(raccourci)}</span></div>
          <label class="caseACocher"><input type="checkbox" id="rappelGarderJaune"${coche}> si elle n'est pas cochée ce jour-là, rester en jaune les jours suivants</label>`;
}
/* l'éditeur, « Chaque semaine » : une case par jour de classe */
/** @param {Note} x */
function joursDuRappelHtml(x) {
  const jour = (/** @type {[number, string]} */ [j, nomDuJour]) =>
    html`<label class="caseACocher"><input type="checkbox" data-jour-semaine="${j}"${(x.jours || []).includes(j) && html` checked`}> ${nomDuJour}</label>`;
  return html`<div class="joursSemaineRappel">${RP_JOURS.map(jour)}</div>`;
}
/* l'éditeur : le rappel visuel déplié (quand il revient, puis le jour ou les jours) */
/** @param {Note} x */
function rappelVisuelHtml(x) {
  const quand = (/** @type {string[]} */ [cle, libelle]) =>
    html`<button class="btn${x.quand === cle ? " on" : ""}" data-quand="${cle}">${libelle}</button>`;
  return html`<div class="noteRappelOptions"><div class="boutonsSegmentes">${QUAND_DU_RAPPEL.map(quand)}</div>
        ${x.quand === "date" ? jourPrecisHtml(x) : ""}
        ${x.quand === "semaine" ? joursDuRappelHtml(x) : ""}</div>`;
}
/* l'éditeur : Supprimer (pour une note déjà enregistrée), Annuler, Enregistrer */
/** @param {boolean} nouveau */
function boutonsDuBasHtml(nouveau) {
  const supprimer = nouveau
    ? ""
    : html`<button class="btn danger" id="boutonSupprimerNote">Supprimer</button><span style="flex:1"></span>`;
  const annulerEnregistrer = html`<button class="btn" id="boutonAnnulerNote">Annuler</button><button class="btn actionPrincipale" id="boutonEnregistrerNote">Enregistrer</button>`;
  return html`<div class="boutonsDialogue">${supprimer}${annulerEnregistrer}</div>`;
}
/* avant d'enregistrer : retire les blancs en trop et les éléments vides de la liste */
/** @param {Note} x @param {boolean} liste */
function nettoyerLaNote(x, liste) {
  x.titre = /** @type {string} */ (x.titre).trim();
  if (x.texte) x.texte = x.texte.replace(/\s+$/, "");
  if (liste)
    x.items = /** @type {ElementDeListe[]} */ (x.items)
      .map(i => ({ texte: /** @type {string} */ (i.texte).trim(), ok: !!i.ok }))
      .filter(i => i.texte);
}
/* avant d'enregistrer : ce qui manque à la note (vide si elle est complète) */
/** @param {Note} x */
function erreurDeLaNote(x) {
  if (!x.titre && !x.texte?.trim() && !x.items?.length)
    return "La note est vide : écrivez un titre, un texte ou un élément de liste.";
  if (x.rappel && x.quand === "date" && !x.date) return "Choisissez le jour du rappel.";
  if (x.rappel && x.quand === "semaine" && !x.jours?.length) return "Cochez au moins un jour pour le rappel.";
  return "";
}
/* dit si deux notes ont le même rappel (quand, date, jours) */
/** @param {?Note | undefined} noteA @param {?Note | undefined} noteB */
function memeRappel(noteA, noteB) {
  return (
    noteA &&
    noteB &&
    noteA.quand === noteB.quand &&
    noteA.date === noteB.date &&
    JSON.stringify(noteA.jours || []) === JSON.stringify(noteB.jours || [])
  );
}
/* la note enregistrée, première moitié : ce qu'elle contient (titre, texte ou liste, couleur, épingle, archive) */
/** @param {Note} x @param {boolean} liste */
function contenuDeLaNote(x, liste) {
  return {
    id: x.id || "n" + Date.now().toString(36),
    type: "note",
    keep: true,
    titre: x.titre,
    texte: liste ? "" : x.texte || "",
    ...(liste ? { items: x.items } : {}),
    couleur: x.couleur || "",
    epingle: !!x.epingle,
    ...(x.archive ? { archive: true } : {}),
  };
}
/* la note enregistrée, seconde moitié : ses dates et son rappel visuel ; même rappel qu'avant : on garde ce qui a été coché */
/** @param {Note} x @param {?Note | undefined} avant */
function rappelDeLaNote(x, avant) {
  const garderLesCoches = memeRappel(avant, x);
  return {
    rappel: !!x.rappel,
    cree: x.cree || new Date().toISOString(),
    modif: new Date().toISOString(),
    quand: x.quand || "date",
    ...(x.quand === "semaine" ? { jours: x.jours } : {}),
    date: x.date || texteDeLaDate(maintenant()),
    ...(x.quand === "date" && x.garder === false ? { garder: false } : {}),
    ...(garderLesCoches && avant?.fait ? { fait: avant.fait } : {}),
    ...(garderLesCoches && avant?.fini ? { fini: true, finiLe: avant.finiLe } : {}),
  };
}
/** Les membres que ce module ajoute à Notes : l'éditeur d'une note, son formulaire, sa relecture et ses branchements.
 *  @typedef {{editeur: (conteneur: HTMLElement) => void,
 *    htmlEditeur: (x: Note, nouveau: boolean, liste: boolean) => string,
 *    lireFormulaire: (conteneur: HTMLElement, x: Note, liste: boolean) => void,
 *    brancherListe: (conteneur: HTMLElement, x: Note, refaire: Refaire) => void,
 *    brancherOptions: (conteneur: HTMLElement, x: Note, liste: boolean, refaire: Refaire) => void,
 *    brancherActions: (conteneur: HTMLElement, x: Note, liste: boolean, lire: () => void) => void}} MembresDeLEditeur */
Notes.declarerPartie(
  /** @satisfies {MembresDeLEditeur & ThisType<import("./notes.js").MembresDesNotes>} */ ({
    /** Affiche l'éditeur de la note en cours d'édition (`Rappels.edition`) dans le conteneur. @param {HTMLElement} conteneur */
    editeur(conteneur) {
      const x = /** @type {Note} */ (Rappels.edition),
        nouveau = !x.id,
        deja = !!conteneur.querySelector(".editionNote");
      x.keep = true;
      const liste = Array.isArray(x.items);
      conteneur.innerHTML = html`${this.htmlEditeur(x, nouveau, liste)}`;
      const lire = () => this.lireFormulaire(conteneur, x, liste);
      /** Relit le formulaire, applique la modification, puis redessine l'éditeur (en redonnant le focus si demandé). */
      /** @type {Refaire} */
      const refaire = (modification, focus) => {
        lire();
        modification?.();
        this.editeur(conteneur);
        if (focus) /** @type {?HTMLElement} */ ($(focus, conteneur))?.focus();
      };
      conteneur.querySelector(".editionNote")?.addEventListener("keydown", evenement => {
        evenement.stopPropagation();
        if (/** @type {KeyboardEvent} */ (evenement).key === "Escape") champ("#boutonAnnulerNote", conteneur).click();
      });
      this.brancherListe(conteneur, x, refaire);
      this.brancherOptions(conteneur, x, liste, refaire);
      this.brancherActions(conteneur, x, liste, lire);
      if (!deja)
        setTimeout(() => {
          if (nouveau)
            /** @type {?HTMLElement} */ (
              liste ? $('[data-element-liste="0"]', conteneur) : $("#champTexteNote", conteneur)
            )?.focus();
        }, 30);
    },
    /* le formulaire de la note : titre, texte ou liste, couleur, épingle, rappel visuel */
    /** @param {Note} x @param {boolean} nouveau @param {boolean} liste */
    htmlEditeur(x, nouveau, liste) {
      const contenuHtml = liste
        ? elementsDeLaListeHtml(/** @type {NoteEnListe} */ (x))
        : html`<textarea id="champTexteNote" rows="6" placeholder="Créer une note…">${x.texte || ""}</textarea>`;
      const debutRappel = html`<label class="caseACocher noteRappelCase"><input type="checkbox" id="caseRappelNote"${this.aRappel(x) && html` checked`}> `;
      const caseRappel = html`${debutRappel}${svg("cloche", "iconeSvg iconeDansTexte")}Rappel visuel : la cloche du haut devient jaune ce jour-là, jusqu'à ce que la note soit cochée</label>`;
      return html`<div class="panneauEnColonne formulaireRappel editionNote" style="${x.couleur ? `--ntc:${x.couleur}` : ""}">
      <h4>${nouveau ? "Nouvelle note" : "Modifier la note"}</h4>
      <input type="text" id="champTitreNote" class="noteTitreSaisie" maxlength="120" value="${x.titre || ""}" placeholder="Titre">
      ${contenuHtml}
      <div class="noteOptions"><button class="btn mini" id="noteBasculerMode">${liste ? "¶ Texte" : html`${svg("coche")} Liste à cocher`}</button>
        ${couleursHtml(x)}
        <label class="caseACocher"><input type="checkbox" id="caseEpinglerNote"${x.epingle && html` checked`}> ${svg("epingle", "iconeSvg iconeDansTexte")}épinglée</label></div>
      ${caseRappel}
      ${this.aRappel(x) ? rappelVisuelHtml(x) : ""}
      ${boutonsDuBasHtml(nouveau)}</div>`;
    },
    /* recopie le formulaire dans la note en cours d'édition */
    /** @param {HTMLElement} conteneur @param {Note} x @param {boolean} liste */
    lireFormulaire(conteneur, x, liste) {
      x.titre = champ("#champTitreNote", conteneur).value;
      if ($("#champTexteNote", conteneur)) x.texte = champ("#champTexteNote", conteneur).value;
      if (liste)
        champs("[data-element-liste]", conteneur).forEach(i => {
          /** @type {ElementDeListe[]} */ (x.items)[+(i.dataset.elementListe ?? 0)].texte = i.value;
        });
      if (liste)
        champs("[data-iok]", conteneur).forEach(i => {
          /** @type {ElementDeListe[]} */ (x.items)[+(i.dataset.iok ?? 0)].ok = i.checked;
        });
      x.epingle = champ("#caseEpinglerNote", conteneur).checked;
      x.rappel = champ("#caseRappelNote", conteneur).checked;
      if ($("#rappelDate", conteneur)) x.date = champ("#rappelDate", conteneur).value;
      if ($("#rappelGarderJaune", conteneur)) x.garder = champ("#rappelGarderJaune", conteneur).checked;
      if (conteneur.querySelector("[data-jour-semaine]"))
        x.jours = champs("[data-jour-semaine]", conteneur)
          .filter(i => i.checked)
          .map(i => +(i.dataset.jourSemaine ?? 0));
    },
    /* éléments d'une liste à cocher : Entrée en ajoute un, Retour arrière sur un élément vide le retire */
    /** @param {HTMLElement} conteneur @param {Note} x @param {Refaire} refaire */
    brancherListe(conteneur, x, refaire) {
      champs("[data-element-liste]", conteneur).forEach(
        i =>
          (i.onkeydown = evenement => {
            if (evenement.key === "Enter") {
              evenement.preventDefault();
              const k = +(i.dataset.elementListe ?? 0);
              refaire(
                () => /** @type {ElementDeListe[]} */ (x.items).splice(k + 1, 0, { texte: "", ok: false }),
                `[data-element-liste="${k + 1}"]`
              );
            } else if (
              evenement.key === "Backspace" &&
              !i.value &&
              /** @type {ElementDeListe[]} */ (x.items).length > 1
            ) {
              evenement.preventDefault();
              const k = +(i.dataset.elementListe ?? 0);
              refaire(
                () => /** @type {ElementDeListe[]} */ (x.items).splice(k, 1),
                `[data-element-liste="${Math.max(0, k - 1)}"]`
              );
            }
          })
      );
      champs("[data-isup]", conteneur).forEach(
        i =>
          (i.onclick = () =>
            refaire(() => {
              /** @type {ElementDeListe[]} */ (x.items).splice(+(i.dataset.isup ?? 0), 1);
              if (!(/** @type {ElementDeListe[]} */ (x.items).length))
                /** @type {ElementDeListe[]} */ (x.items).push({ texte: "", ok: false });
            }))
      );
      $("#noteAjouterElement", conteneur)?.addEventListener("click", () =>
        refaire(
          () => /** @type {ElementDeListe[]} */ (x.items).push({ texte: "", ok: false }),
          `[data-element-liste="${/** @type {ElementDeListe[]} */ (x.items).length}"]`
        )
      );
    },
    /* texte ou liste, couleur, rappel visuel (quand, jours, raccourcis) */
    /** @param {HTMLElement} conteneur @param {Note} x @param {boolean} liste @param {Refaire} refaire */
    brancherOptions(conteneur, x, liste, refaire) {
      champ("#noteBasculerMode", conteneur).onclick = () =>
        refaire(() => {
          if (liste) {
            x.texte = /** @type {ElementDeListe[]} */ (x.items)
              .map(i => i.texte)
              .filter(Boolean)
              .join("\n");
            x.items = null;
          } else {
            const lignes = String(x.texte || "")
              .split("\n")
              .map(ligne => ligne.replace(/^\s*[-•*]\s*/, "").trim())
              .filter(Boolean);
            x.items = (lignes.length ? lignes : [""]).map(ligne => ({ texte: ligne, ok: false }));
            x.texte = "";
          }
        });
      champs("[data-coul]", conteneur).forEach(
        pastille => (pastille.onclick = () => refaire(() => (x.couleur = pastille.dataset.coul)))
      );
      champ("#caseRappelNote", conteneur).onchange = () =>
        refaire(() => {
          if (x.rappel && !x.quand) x.quand = "date";
        });
      champs("[data-quand]", conteneur).forEach(
        bouton =>
          (bouton.onclick = () =>
            refaire(() => {
              x.quand = bouton.dataset.quand;
              if (x.quand === "date" && !x.date) x.date = texteDeLaDate(maintenant());
            }))
      );
      champs("[data-jour-rapide]", conteneur).forEach(
        bouton => (bouton.onclick = () => refaire(() => (x.date = bouton.dataset.jourRapide)))
      );
    },
    /* Annuler, Supprimer et Enregistrer */
    /** @param {HTMLElement} conteneur @param {Note} x @param {boolean} liste @param {() => void} lire */
    brancherActions(conteneur, x, liste, lire) {
      champ("#boutonAnnulerNote", conteneur).onclick = () => {
        Rappels.editer(null);
        Rappels.rendre(true);
      };
      $("#boutonSupprimerNote", conteneur)?.addEventListener("click", async () => {
        if (
          await Dialogue.confirmer(`Supprimer la note « ${esc(Rappels.libelle(x))} » ?`, {
            ok: "Supprimer",
            danger: true,
          })
        ) {
          Rappels.editer(null);
          Rappels.sauver((/** @type {Rappel[]} */ toutes) =>
            toutes.splice(
              toutes.findIndex(note => note.id === x.id),
              1
            )
          );
        }
      });
      champ("#boutonEnregistrerNote", conteneur).onclick = () => {
        lire();
        nettoyerLaNote(x, liste);
        const erreur = erreurDeLaNote(x);
        if (erreur) return toast(erreur, "warn");
        const avant = this.notes().find((/** @type {Note} */ note) => note.id === x.id);
        const enregistree = { ...contenuDeLaNote(x, liste), ...rappelDeLaNote(x, avant) };
        Rappels.editer(null);
        Rappels.sauver((/** @type {Rappel[]} */ toutes) => {
          const i = toutes.findIndex(note => note.id === enregistree.id);
          if (i >= 0) toutes[i] = enregistree;
          else toutes.push(enregistree);
        });
        const rappel = enregistree.rappel ? " · rappel visuel : " + Rappels.resume(enregistree) : "";
        toast(`Note enregistrée${rappel}.`);
      };
    },
  })
);
