/* Notes : l'onglet « Notes » du panneau Rappels, à la manière d'un bloc-notes (titre, texte ou liste à cocher, couleur,
   épinglée, archivée, recherche), chaque note pouvant porter un rappel visuel (un jour précis, chaque semaine ou chaque
   jour de classe : ce jour-là la cloche de la barre devient jaune jusqu'à ce qu'on la coche).
   Couche : fonctions (entete/). Emploie rappels.js (Rappels : liste, édition, sauvegarde), entete-couleurs.js et le socle
     (norm : recherche sans accents) ; s'inscrit auprès de Rappels (Rappels.declarerOngletNotes), qui l'appelle.
   Données : aucune qui lui soit propre : les notes sont rangées avec les alarmes dans reglages/rappels.json (type
     « note », keep: true), écrites par Rappels.sauver ; les anciennes « notes à ne pas oublier » deviennent des notes avec
     rappel visuel. Mode remplaçant : l'onglet n'est pas montré.
   L'éditeur d'une note (formulaire, relecture, enregistrement) est dans notes-editeur.js : partie de Notes (declarerPartie).
   Accroches : aucune écoutée ni annoncée ; journee/widgets-classe.js emploie Notes.notes et Notes.nouvelle (notes de
     l'Accueil).
   Pourquoi ainsi : l'éditeur est coupé en méthodes (formulaire, lecture, liste, options, actions) qui se passent le
     brouillon (x) : il se redessine entier à chaque changement (refaire), et la saisie est relue avant (lireFormulaire). */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, esc, html } from "../coeur/page.js";
import { maintenant, texteDeLaDate, texteDeRecherche } from "../coeur/temps.js";
import { COULEURS_NOTES } from "./entete-couleurs.js";
import { Rappels } from "./rappels.js";

/** @typedef {import("./rappels.js").Rappel} Rappel
 *  @typedef {import("./rappels.js").Entree} Entree
 *  @typedef {import("./rappels.js").ElementDeListe} ElementDeListe
 *  @typedef {import("./rappels.js").BrouillonDeRappel} BrouillonDeRappel */
/** Une note dont le contenu est une liste à cocher. @typedef {Rappel & {items: ElementDeListe[]}} NoteEnListe */

/** Les éléments d'une partie de la page qui répondent au sélecteur, vus comme des éléments HTML (pour poser leurs écouteurs).
 *  @param {ParentNode} racine @param {string} selecteur @returns {NodeListOf<HTMLElement>} */
const elementsDe = (racine, selecteur) => /** @type {NodeListOf<HTMLElement>} */ (racine.querySelectorAll(selecteur));
/** Les couleurs d'une note (valeur, nom) : « Sans couleur », jaune, orange, rose, vert, bleu, violet, gris. */
const NT_COULEURS = [
  ["", "Sans couleur"],
  [COULEURS_NOTES.jaune, "Jaune"],
  [COULEURS_NOTES.orange, "Orange"],
  [COULEURS_NOTES.rose, "Rose"],
  [COULEURS_NOTES.vert, "Vert"],
  [COULEURS_NOTES.bleu, "Bleu"],
  [COULEURS_NOTES.violet, "Violet"],
  [COULEURS_NOTES.gris, "Gris"],
];
/* l'onglet : la phrase quand aucune note n'est montrée */
const AUCUNE_NOTE =
  "Aucune note. Une idée, une liste de matériel, un message pour les parents : « ＋ Nouvelle note ». " +
  "Un rappel visuel (la cloche jaune, en haut) est possible pour chaque note.";
/* l'onglet, en archives : le bandeau qui explique les archives et ramène aux notes (la page ferme le bloc : fermerArchivesHtml) */
function enTeteDesArchivesHtml() {
  const explication =
    "elles n'allument plus la cloche ; la flèche de retour sur une note pour la remettre avec les autres";
  const titre = html`<div class="noteArchivesZone"><div class="noteArchivesEnTete"><b>${svg("archives", "iconeSvg iconeDansTexte")}Notes archivées</b>`;
  const retour = html`<span class="small">${explication}</span><button class="btn mini" data-ntretour>${svg("annuler")} Revenir aux notes</button></div>`;
  return html`${titre}${retour}`;
}
/* l'onglet, en archives : la fin du bloc ouvert par le bandeau */
const fermerArchivesHtml = html.brut("</div>");
/* l'onglet : les notes à cocher aujourd'hui (celles dont le rappel visuel tombe ce jour) */
/** @param {Entree[]} duJour */
function aNePasOublierHtml(duJour) {
  // une case par note du jour, cochée si elle est déjà faite
  const ligne = /** @param {Entree} entree */ ({ x, e: etat }) => {
    const fait = etat === "fait";
    const debut = html`<label class="ligneRappel note${fait ? " fait" : ""}"><input type="checkbox" data-cocher="${x.id}"${fait && html` checked`}>`;
    return html`${debut}<span class="texteRappel">${Rappels.libelle(x)}</span></label>`;
  };
  return html`<div class="noteAujourdhui"><b>À ne pas oublier aujourd'hui</b>${duJour.map(ligne)}</div>`;
}
/* une carte en liste à cocher : ses 12 premiers éléments, puis combien il en reste */
/** @param {NoteEnListe} x */
function listeDeLaCarteHtml(x) {
  /* un élément : sa case à cocher et son texte */
  const element = /** @param {ElementDeListe} item @param {number} indice */ (item, indice) => {
    const debut = html`<li class="${item.ok ? "ok" : ""}"><label class="elementCochableNote">`;
    const caseACocher = html`<input type="checkbox" data-element-liste="${x.id}|${indice}"${item.ok && html` checked`}>`;
    return html`${debut}${caseACocher} <span>${item.texte}</span></label></li>`;
  };
  const reste = x.items.length > 12 ? html`<li class="small">… ${x.items.length - 12} de plus</li>` : "";
  return html`<ul class="noteElements">${x.items.slice(0, 12).map(element)}${reste}</ul>`;
}
/* une carte : la pastille du rappel visuel (allumée aujourd'hui, ou déjà faite) */
/** @param {Rappel} x @param {?string} etat */
function pastilleDuRappelHtml(x, etat) {
  let classe = "";
  if (etat === "actif") classe = " on";
  else if (etat === "fait") classe = " fait";
  const fait = etat === "fait" ? " · fait" : "";
  const cloche = svg("cloche", "iconeSvg iconeDansTexte");
  return html`<span class="pastilleRappelNote${classe}" title="Rappel visuel : la cloche du haut devient jaune ces jours-là">${cloche}${Rappels.resume(x)}${fait}</span>`;
}
/* une carte : épingler, archiver (ou sortir des archives), supprimer */
/** @param {Rappel} x */
function boutonsDeLaCarteHtml(x) {
  const infoEpingle = x.epingle ? "Désépingler" : "Épingler en haut";
  const infoArchive = x.archive ? "Sortir des archives" : "Archiver";
  return html`<span class="noteActions"><button class="boutonActionNote${x.epingle ? " on" : ""}" data-epingler="${x.id}" title="${infoEpingle}">${svg("epingle")}</button>
        <button class="boutonActionNote" data-archiver="${x.id}" title="${infoArchive}">${svg(x.archive ? "annuler" : "archives")}</button>
        <button class="boutonActionNote" data-nsup="${x.id}" title="Supprimer">${svg("corbeille")}</button></span>`;
}
/** Les notes du panneau Rappels : le cœur (ce module : la grille de cartes, la recherche, les archives) et l'éditeur
 *  d'une note, ajouté par notes-editeur.js.
 *  @typedef {CoeurDesNotes & import("./notes-editeur.js").MembresDeLEditeur} MembresDesNotes */
/** Les membres écrits dans ce module.
 *  @typedef {{recherche: string, declarerPartie: (partie: PartieDObjet<MembresDesNotes>) => void, archives: boolean,
 *    notes: () => Rappel[], aRappel: (x: BrouillonDeRappel) => boolean, nouvelle: () => BrouillonDeRappel,
 *    html: () => MorceauHtml, barreHtml: (nombreArch: number) => MorceauHtml,
 *    epingleesHtml: (epinglees: Rappel[], autres: Rappel[], jourIso: string) => MorceauHtml,
 *    carte: (x: Rappel, jourIso: string) => MorceauHtml, brancher: (conteneur: HTMLElement) => void,
 *    brancherBarre: (conteneur: HTMLElement) => void, brancherCartes: (conteneur: HTMLElement) => void}} CoeurDesNotes */
const Notes = /** @type {MembresDesNotes} */ (
  /** @satisfies {CoeurDesNotes & ThisType<MembresDesNotes>} */ ({
    /** Le texte cherché dans les notes. */
    recherche: "",
    /** Une partie de l'objet écrite dans un autre module (notes-editeur.js) : elle ajoute ses membres ici, sans en remplacer un.
     *  @param {PartieDObjet<MembresDesNotes>} partie */
    declarerPartie(partie) {
      for (const cle of Object.keys(partie)) {
        if (Object.hasOwn(this, cle))
          throw new Error(`Notes.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
        /** @type {Record<string, unknown>} */ (this)[cle] = /** @type {Record<string, unknown>} */ (partie)[cle];
      }
    },
    /** Vrai quand les notes archivées sont montrées. */
    archives: false,
    /** Les notes de la liste des rappels. @returns {Rappel[]} */
    notes() {
      return Rappels.liste().filter(/** @param {Rappel} rappel */ rappel => rappel.type === "note");
    },
    /** @param {BrouillonDeRappel} x */
    aRappel(x) {
      return x.rappel !== false;
    },
    /** Une note vide : texte simple, rappel visuel éteint, jour d'aujourd'hui. */
    nouvelle() {
      return {
        type: "note",
        keep: true,
        titre: "",
        texte: "",
        items: null,
        couleur: "",
        epingle: false,
        rappel: false,
        quand: "date",
        date: texteDeLaDate(maintenant()),
        jours: [maintenant().getDay()].filter(j => j >= 1 && j <= 5),
      };
    },
    /* ---------- l'onglet ---------- */
    html() {
      const requete = texteDeRecherche(this.recherche),
        tout = this.notes(),
        jourIso = texteDeLaDate(maintenant());
      const trouve = /** @param {Rappel} note */ note =>
        !requete ||
        texteDeRecherche(
          [note.titre, note.texte, ...(note.items || []).map(/** @param {ElementDeListe} i */ i => i.texte)].join(" ")
        ).includes(requete);
      const auj = Rappels.aujourdhui().filter(/** @param {Entree} rappel */ rappel => rappel.x.type === "note");
      const vis = tout.filter(/** @param {Rappel} note */ note => !!note.archive === this.archives && trouve(note)),
        epinglees = vis.filter(/** @param {Rappel} note */ note => note.epingle),
        autres = vis.filter(/** @param {Rappel} note */ note => !note.epingle);
      const nombreArch = tout.filter(/** @param {Rappel} note */ note => note.archive).length;
      let explication = AUCUNE_NOTE;
      if (requete) explication = "Aucune note ne contient ce texte.";
      if (this.archives) explication = "Aucune note archivée.";
      return html`${this.barreHtml(nombreArch)}
      ${this.archives ? enTeteDesArchivesHtml() : ""}
      ${!this.archives && auj.length ? aNePasOublierHtml(auj) : ""}
      ${epinglees.length ? this.epingleesHtml(epinglees, autres, jourIso) : ""}
      <div class="noteGrille">${autres.map(/** @param {Rappel} autre */ autre => this.carte(autre, jourIso))}</div>
      ${vis.length ? "" : html`<p class="small noteVide">${explication}</p>`}${this.archives ? fermerArchivesHtml : ""}`;
    },
    /* la barre du haut : nouvelle note, nouvelle liste, recherche, archives (avec leur nombre) */
    /** @param {number} nombreArch */
    barreHtml(nombreArch) {
      const nouvelle = html`<button class="btn actionPrincipale" data-ntnv>＋ Nouvelle note</button>`;
      const liste = html`<button class="btn" data-ntnv="liste" title="Nouvelle liste à cocher">${svg("coche")} Liste</button>`;
      const debutArchives = html`<button class="btn mini${this.archives ? " on" : ""}" id="noteBoutonArchives" title="Voir les notes archivées">`;
      const iconeArchives = svg("archives", "iconeSvg iconeDansTexte");
      const archives = html`${debutArchives}${iconeArchives}Archives${nombreArch ? ` (${nombreArch})` : ""}</button>`;
      return html`<div class="notesBarre">${nouvelle}${liste}
        <input type="search" id="champRechercheNotes" placeholder="Rechercher dans les notes" value="${this.recherche}">
        ${archives}</div>`;
    },
    /* les notes épinglées, en premier, puis le titre « Autres » s'il en reste */
    /** @param {Rappel[]} epinglees @param {Rappel[]} autres @param {string} jourIso */
    epingleesHtml(epinglees, autres, jourIso) {
      const cartes = epinglees.map(/** @param {Rappel} epinglee */ epinglee => this.carte(epinglee, jourIso));
      const titreAutres = autres.length ? html`<div class="noteSection">Autres</div>` : "";
      return html`<div class="noteSection">${svg("epingle", "iconeSvg iconeDansTexte")}Épinglées</div><div class="noteGrille">${cartes}</div>${titreAutres}`;
    },
    /** Dessine la carte d'une note : titre, texte ou liste à cocher, rappel et boutons. */
    /** @param {Rappel} x @param {string} jourIso */
    carte(x, jourIso) {
      const e = Rappels.etat(x);
      let corps = "";
      if (x.items?.length) corps = listeDeLaCarteHtml(/** @type {NoteEnListe} */ (x));
      else if (x.texte) corps = html`<div class="texteCarteNote">${x.texte}</div>`;
      const style = x.couleur ? `--ntc:${x.couleur}` : "";
      const enTete = x.titre ? html`<b class="noteTitre">${x.titre}</b>` : "";
      return html`<div class="carteNote${e === "actif" ? " rpOn" : ""}" data-note-identifiant="${x.id}" style="${style}" tabindex="0" title="Cliquer pour modifier">
      ${enTete}${corps}
      ${this.aRappel(x) ? pastilleDuRappelHtml(x, e) : ""}
      ${boutonsDeLaCarteHtml(x)}</div>`;
    },
    /** @param {HTMLElement} conteneur */
    brancher(conteneur) {
      this.brancherBarre(conteneur);
      this.brancherCartes(conteneur);
    },
    /* la recherche, les archives et les boutons « Nouvelle note » / « Liste à cocher » */
    /** @param {HTMLElement} conteneur */
    brancherBarre(conteneur) {
      const champ = $("#champRechercheNotes", conteneur);
      if (champ) {
        champ.oninput = () => {
          this.recherche = /** @type {string} */ (champ.value);
          const position = champ.selectionStart;
          Rappels.rendre(true);
          const n = $("#champRechercheNotes", /** @type {HTMLElement} */ (Rappels.corps));
          if (n) {
            n.focus();
            n.setSelectionRange?.(position ?? null, position ?? null);
          }
        };
        champ.onkeydown = /** @param {Event} evenement */ evenement => evenement.stopPropagation();
      }
      $("#noteBoutonArchives", conteneur)?.addEventListener("click", () => {
        this.archives = !this.archives;
        Rappels.rendre(true);
      });
      $("[data-ntretour]", conteneur)?.addEventListener("click", () => {
        this.archives = false;
        Rappels.rendre(true);
      });
      elementsDe(conteneur, "[data-ntnv]").forEach(
        element =>
          (element.onclick = () => {
            const n = this.nouvelle();
            if (element.dataset.ntnv === "liste") n.items = [{ texte: "", ok: false }];
            Rappels.editer(n);
            Rappels.rendre(true);
          })
      );
    },
    /* ce qui se fait sur une carte : épingler, archiver, supprimer, cocher un élément, ouvrir l'éditeur */
    /** @param {HTMLElement} conteneur */
    brancherCartes(conteneur) {
      /** Modifie une note de la liste (par son identifiant) et note l'heure de modification. */
      const modif = /** @param {string} id @param {(note: Rappel) => void} changement */ (id, changement) =>
        Rappels.sauver(toutes => {
          const x = toutes.find(note => note.id === id);
          if (x) {
            changement(x);
            x.modif = new Date().toISOString();
          }
        });
      elementsDe(conteneur, "[data-epingler]").forEach(
        element =>
          (element.onclick = evenement => {
            evenement.stopPropagation();
            modif(element.dataset.epingler ?? "", n => (n.epingle = !n.epingle));
          })
      );
      elementsDe(conteneur, "[data-archiver]").forEach(
        element =>
          (element.onclick = evenement => {
            evenement.stopPropagation();
            modif(element.dataset.archiver ?? "", n => {
              n.archive = !n.archive;
              if (n.archive) n.epingle = false;
            });
            toast(this.archives ? "Note sortie des archives." : "Note archivée (« Archives » pour la retrouver).");
          })
      );
      elementsDe(conteneur, "[data-nsup]").forEach(
        element =>
          (element.onclick = async evenement => {
            evenement.stopPropagation();
            const n = this.notes().find(note => note.id === element.dataset.nsup);
            if (
              n &&
              (await Dialogue.confirmer(`Supprimer la note « ${esc(Rappels.libelle(n))} » ?`, {
                ok: "Supprimer",
                danger: true,
              }))
            )
              Rappels.sauver(toutes =>
                toutes.splice(
                  toutes.findIndex(note => note.id === n.id),
                  1
                )
              );
          })
      );
      elementsDe(conteneur, "[data-element-liste]").forEach(i => {
        i.onclick = evenement => evenement.stopPropagation();
        i.onchange = () => {
          const [id, k] = /** @type {[string, number]} */ (
            /** @type {unknown} */ ((i.dataset.elementListe ?? "").split("|"))
          );
          modif(id, n => {
            if (n.items?.[k]) n.items[k].ok = i.checked;
          });
        };
      });
      elementsDe(conteneur, ".noteElements label").forEach(
        etiquette => (etiquette.onclick = evenement => evenement.stopPropagation())
      );
      elementsDe(conteneur, ".carteNote").forEach(carte => {
        /** Ouvre l'éditeur sur une copie de la note de la carte. */
        const ouvrir = () => {
          Rappels.editer(
            /** @type {Rappel} */ (
              structuredClone(this.notes().find(note => note.id === carte.dataset.noteIdentifiant))
            )
          );
          if (Rappels.edition) Rappels.rendre(true);
        };
        carte.onclick = ouvrir;
        carte.onkeydown = /** @param {KeyboardEvent} evenement */ evenement => {
          if (evenement.key === "Enter" && evenement.target === carte) ouvrir();
        };
      });
    },
  })
);

Rappels.declarerOngletNotes(Notes);

export { NT_COULEURS, Notes };
