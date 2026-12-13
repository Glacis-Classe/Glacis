/* Notes : l'onglet « Notes » du panneau Rappels, à la manière d'un bloc-notes (titre, texte ou liste à cocher, couleur,
   épinglée, archivée, recherche), chaque note pouvant porter un rappel visuel (un jour précis, chaque semaine ou chaque
   jour de classe : ce jour-là le « ! » devient jaune jusqu'à ce qu'on la coche).
   Couche : fonctions (entete/). Emploie rappels.js (Rappels : liste, édition, sauvegarde) et le socle (norm : recherche
     sans accents) ; s'inscrit auprès de Rappels (Rappels.declarerOngletNotes), qui l'appelle.
   Données : aucune qui lui soit propre : les notes sont rangées avec les alarmes dans reglages/rappels.json (type
     « note », keep: true), écrites par Rappels.sauver ; les anciennes « notes à ne pas oublier » deviennent des notes avec
     rappel visuel. Mode remplaçant : l'onglet n'est pas montré.
   Accroches : aucune écoutée ni annoncée ; journee/widgets-classe.js emploie Notes.notes et Notes.nouvelle (notes de
     l'Accueil).
   Pourquoi ainsi : l'éditeur est coupé en méthodes (formulaire, lecture, liste, options, actions) qui se passent le
     brouillon (x) : il se redessine entier à chaque changement (refaire), et la saisie est relue avant (lireFormulaire). */
import { $, esc } from "../coeur/page.js";
import { maintenant, texteDeLaDate, texteDeRecherche } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Dialogue } from "../coeur/dialogues.js";
import { Rappels, RP_JOURS } from "./rappels.js";

/** Les couleurs d'une note (valeur, nom) : « Sans couleur », jaune, orange, rose, vert, bleu, violet, gris. */
const NT_COULEURS = [
  ["", "Sans couleur"],
  ["#fff4b8", "Jaune"],
  ["#ffd9b0", "Orange"],
  ["#fbd0dc", "Rose"],
  ["#d6f2d0", "Vert"],
  ["#cfe6ff", "Bleu"],
  ["#e3d7fb", "Violet"],
  ["#e8eaed", "Gris"],
];
/** Les notes du panneau Rappels : la grille de cartes, la recherche, les archives, l'éditeur d'une note (texte ou liste à cocher, couleur, épingle, rappel visuel). */
const Notes = {
  recherche: "",
  archives: false,
  notes() {
    return Rappels.liste().filter(x => x.type === "note");
  },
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
    const trouve = x =>
      !requete ||
      texteDeRecherche([x.titre, x.texte, ...(x.items || []).map(i => i.texte)].join(" ")).includes(requete);
    const auj = Rappels.aujourdhui().filter(rappel => rappel.x.type === "note");
    const vis = tout.filter(x => !!x.archive === this.archives && trouve(x)),
      epinglees = vis.filter(x => x.epingle),
      autres = vis.filter(x => !x.epingle);
    const nombreArch = tout.filter(x => x.archive).length;
    return `<div class="ntBar"><button class="btn actionPrincipale" data-ntnv>＋ Nouvelle note</button><button class="btn" data-ntnv="liste" title="Nouvelle liste à cocher">${svg("coche")} Liste</button>
        <input type="search" id="champRechercheNotes" placeholder="Rechercher dans les notes" value="${esc(this.recherche)}">
        <button class="btn mini${this.archives ? " on" : ""}" id="ntArch" title="Voir les notes archivées">${svg("archives", "iconeSvg iconeDansTexte")}Archives${nombreArch ? ` (${nombreArch})` : ""}</button></div>
      ${this.archives ? `<div class="ntArchZ"><div class="ntArchH"><b>${svg("archives", "iconeSvg iconeDansTexte")}Notes archivées</b><span class="small">elles n'allument plus le « ! » ; la flèche de retour sur une note pour la remettre avec les autres</span><button class="btn mini" data-ntretour>${svg("annuler")} Revenir aux notes</button></div>` : ""}
      ${!this.archives && auj.length ? `<div class="ntAuj"><b>À ne pas oublier aujourd'hui</b>${auj.map(({ x, e }) => `<label class="ligneRappel note${e === "fait" ? " fait" : ""}"><input type="checkbox" data-cocher="${x.id}"${e === "fait" ? " checked" : ""}><span class="texteRappel">${esc(Rappels.libelle(x))}</span></label>`).join("")}</div>` : ""}
      ${epinglees.length ? `<div class="ntSec">📌 Épinglées</div><div class="ntGrille">${epinglees.map(epinglee => this.carte(epinglee, jourIso)).join("")}</div>${autres.length ? `<div class="ntSec">Autres</div>` : ""}` : ""}
      <div class="ntGrille">${autres.map(autre => this.carte(autre, jourIso)).join("")}</div>
      ${vis.length ? "" : `<p class="small ntVide">${this.archives ? "Aucune note archivée." : requete ? "Aucune note ne contient ce texte." : "Aucune note. Une idée, une liste de matériel, un message pour les parents : « ＋ Nouvelle note ». Un rappel visuel (le « ! » jaune) est possible pour chaque note."}</p>`}${this.archives ? "</div>" : ""}`;
  },
  /** Dessine la carte d'une note : titre, texte ou liste à cocher, rappel et boutons. */
  carte(x, jourIso) {
    const e = Rappels.etat(x),
      avecRappel = this.aRappel(x);
    const corps = x.items?.length
      ? `<ul class="ntItems">${x.items
          .slice(0, 12)
          .map(
            (element, indice) =>
              `<li class="${element.ok ? "ok" : ""}"><label class="elementCochableNote"><input type="checkbox" data-element-liste="${x.id}|${indice}"${element.ok ? " checked" : ""}> <span>${esc(element.texte)}</span></label></li>`
          )
          .join("")}${x.items.length > 12 ? `<li class="small">… ${x.items.length - 12} de plus</li>` : ""}</ul>`
      : x.texte
        ? `<div class="texteCarteNote">${esc(x.texte)}</div>`
        : "";
    return `<div class="carteNote${e === "actif" ? " rpOn" : ""}" data-note-identifiant="${x.id}" style="${x.couleur ? `--ntc:${x.couleur}` : ""}" tabindex="0" title="Cliquer pour modifier">
      ${x.titre ? `<b class="ntT">${esc(x.titre)}</b>` : ""}${corps}
      ${avecRappel ? `<span class="pastilleRappelNote${e === "actif" ? " on" : e === "fait" ? " fait" : ""}" title="Rappel visuel : le « ! » devient jaune ces jours-là">🔔 ${esc(Rappels.resume(x))}${e === "fait" ? " · fait" : ""}</span>` : ""}
      <span class="ntAct"><button class="boutonActionNote${x.epingle ? " on" : ""}" data-epingler="${x.id}" title="${x.epingle ? "Désépingler" : "Épingler en haut"}">${svg("epingle")}</button>
        <button class="boutonActionNote" data-archiver="${x.id}" title="${x.archive ? "Sortir des archives" : "Archiver"}">${svg(x.archive ? "annuler" : "archives")}</button>
        <button class="boutonActionNote" data-nsup="${x.id}" title="Supprimer">${svg("corbeille")}</button></span></div>`;
  },
  brancher(conteneur) {
    this.brancherBarre(conteneur);
    this.brancherCartes(conteneur);
  },
  /* la recherche, les archives et les boutons « Nouvelle note » / « Liste à cocher » */
  brancherBarre(conteneur) {
    const champ = $("#champRechercheNotes", conteneur);
    if (champ) {
      champ.oninput = () => {
        this.recherche = champ.value;
        const position = champ.selectionStart;
        Rappels.rendre(true);
        const n = $("#champRechercheNotes", Rappels.corps);
        if (n) {
          n.focus();
          n.setSelectionRange(position, position);
        }
      };
      champ.onkeydown = evenement => evenement.stopPropagation();
    }
    $("#ntArch", conteneur)?.addEventListener("click", () => {
      this.archives = !this.archives;
      Rappels.rendre(true);
    });
    $("[data-ntretour]", conteneur)?.addEventListener("click", () => {
      this.archives = false;
      Rappels.rendre(true);
    });
    conteneur.querySelectorAll("[data-ntnv]").forEach(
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
  brancherCartes(conteneur) {
    /** Modifie une note de la liste (par son identifiant) et note l'heure de modification. */
    const modif = (id, changement) =>
      Rappels.sauver(toutes => {
        const x = toutes.find(note => note.id === id);
        if (x) {
          changement(x);
          x.modif = new Date().toISOString();
        }
      });
    conteneur.querySelectorAll("[data-epingler]").forEach(
      element =>
        (element.onclick = evenement => {
          evenement.stopPropagation();
          modif(element.dataset.epingler, n => (n.epingle = !n.epingle));
        })
    );
    conteneur.querySelectorAll("[data-archiver]").forEach(
      element =>
        (element.onclick = evenement => {
          evenement.stopPropagation();
          modif(element.dataset.archiver, n => {
            n.archive = !n.archive;
            if (n.archive) n.epingle = false;
          });
          toast(this.archives ? "Note sortie des archives." : "Note archivée (🗃 Archives pour la retrouver).");
        })
    );
    conteneur.querySelectorAll("[data-nsup]").forEach(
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
    conteneur.querySelectorAll("[data-element-liste]").forEach(i => {
      i.onclick = evenement => evenement.stopPropagation();
      i.onchange = () => {
        const [id, k] = i.dataset.elementListe.split("|");
        modif(id, n => {
          if (n.items?.[k]) n.items[k].ok = i.checked;
        });
      };
    });
    conteneur
      .querySelectorAll(".ntItems label")
      .forEach(etiquette => (etiquette.onclick = evenement => evenement.stopPropagation()));
    conteneur.querySelectorAll(".carteNote").forEach(carte => {
      const ouvrir = () => {
        Rappels.editer(structuredClone(this.notes().find(note => note.id === carte.dataset.noteIdentifiant)));
        if (Rappels.edition) Rappels.rendre(true);
      };
      carte.onclick = ouvrir;
      carte.onkeydown = evenement => {
        if (evenement.key === "Enter" && evenement.target === carte) ouvrir();
      };
    });
  },
  /* ---------- l'éditeur d'une note ---------- */
  editeur(conteneur) {
    const x = Rappels.edition,
      nouveau = !x.id,
      deja = !!conteneur.querySelector(".editionNote");
    x.keep = true;
    const liste = Array.isArray(x.items);
    conteneur.innerHTML = this.htmlEditeur(x, nouveau, liste);
    const lire = () => this.lireFormulaire(conteneur, x, liste);
    /** Relit le formulaire, applique la modification, puis redessine l'éditeur (en redonnant le focus si demandé). */
    const refaire = (modification, focus) => {
      lire();
      modification?.();
      this.editeur(conteneur);
      if (focus) $(focus, conteneur)?.focus();
    };
    conteneur.querySelector(".editionNote").addEventListener("keydown", evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Escape") $("#boutonAnnulerNote", conteneur).click();
    });
    this.brancherListe(conteneur, x, refaire);
    this.brancherOptions(conteneur, x, liste, refaire);
    this.brancherActions(conteneur, x, liste, lire);
    if (!deja)
      setTimeout(() => {
        if (nouveau) (liste ? $('[data-element-liste="0"]', conteneur) : $("#champTexteNote", conteneur))?.focus();
      }, 30);
  },
  /* le formulaire de la note : titre, texte ou liste, couleur, épingle, rappel visuel */
  htmlEditeur(x, nouveau, liste) {
    return `<div class="panneauEnColonne formulaireRappel editionNote" style="${x.couleur ? `--ntc:${x.couleur}` : ""}">
      <h4>${nouveau ? "Nouvelle note" : "Modifier la note"}</h4>
      <input type="text" id="champTitreNote" class="ntTiI" maxlength="120" value="${esc(x.titre || "")}" placeholder="Titre">
      ${
        liste
          ? `<div class="listeElementsNote">${x.items.map((element, indice) => `<div class="ntLiR"><input type="checkbox" data-iok="${indice}"${element.ok ? " checked" : ""}><input type="text" data-element-liste="${indice}" value="${esc(element.texte)}" placeholder="Élément de la liste" maxlength="200"><button class="btn mini" data-isup="${indice}" title="Retirer">${svg("fermer")}</button></div>`).join("")}
          <button class="btn mini" id="ntAddI">＋ Élément</button></div>`
          : `<textarea id="champTexteNote" rows="6" placeholder="Créer une note…">${esc(x.texte || "")}</textarea>`
      }
      <div class="ntOpts"><button class="btn mini" id="ntMode">${liste ? "¶ Texte" : `${svg("coche")} Liste à cocher`}</button>
        <span class="ntCoul" role="group" aria-label="Couleur">${NT_COULEURS.map(([teinte, n]) => `<button class="pastilleCouleurNote${(x.couleur || "") === teinte ? " on" : ""}" data-coul="${teinte}" style="--c:${teinte || "#fff"}" title="${n}" aria-label="${n}"></button>`).join("")}</span>
        <label class="caseACocher"><input type="checkbox" id="caseEpinglerNote"${x.epingle ? " checked" : ""}> 📌 épinglée</label></div>
      <label class="caseACocher ntRpCk"><input type="checkbox" id="caseRappelNote"${this.aRappel(x) ? " checked" : ""}> 🔔 Rappel visuel : le « ! » devient jaune ce jour-là, jusqu'à ce que la note soit cochée</label>
      ${
        this.aRappel(x)
          ? `<div class="ntRpO"><div class="boutonsSegmentes">${[
              ["date", "📅 Un jour précis"],
              ["semaine", "Chaque semaine"],
              ["classe", "Chaque jour de classe"],
            ]
              .map(
                ([k, libelle]) =>
                  `<button class="btn${x.quand === k ? " on" : ""}" data-quand="${k}">${esc(libelle)}</button>`
              )
              .join("")}</div>
        ${
          x.quand === "date"
            ? `<div class="rpJour"><label>Le <input type="date" id="rpDate" value="${esc(x.date || texteDeLaDate(maintenant()))}"></label>
          <span class="boutonsSegmentes">${Rappels.raccourcis()
            .map(
              ([libelle, valeur]) =>
                `<button class="btn mini${(x.date || texteDeLaDate(maintenant())) === valeur ? " on" : ""}" data-jour-rapide="${valeur}">${esc(libelle)}</button>`
            )
            .join("")}</span></div>
          <label class="caseACocher"><input type="checkbox" id="rpGarder"${x.garder === false ? "" : " checked"}> si elle n'est pas cochée ce jour-là, rester en jaune les jours suivants</label>`
            : ""
        }
        ${x.quand === "semaine" ? `<div class="joursSemaineRappel">${RP_JOURS.map(([j, n]) => `<label class="caseACocher"><input type="checkbox" data-jour-semaine="${j}"${(x.jours || []).includes(j) ? " checked" : ""}> ${n}</label>`).join("")}</div>` : ""}</div>`
          : ""
      }
      <div class="boutonsDialogue">${nouveau ? "" : `<button class="btn danger" id="boutonSupprimerNote">Supprimer</button><span style="flex:1"></span>`}<button class="btn" id="boutonAnnulerNote">Annuler</button><button class="btn actionPrincipale" id="boutonEnregistrerNote">Enregistrer</button></div></div>`;
  },
  /* recopie le formulaire dans la note en cours d'édition */
  lireFormulaire(conteneur, x, liste) {
    x.titre = $("#champTitreNote", conteneur).value;
    if ($("#champTexteNote", conteneur)) x.texte = $("#champTexteNote", conteneur).value;
    if (liste)
      conteneur.querySelectorAll("[data-element-liste]").forEach(i => {
        x.items[+i.dataset.elementListe].texte = i.value;
      });
    if (liste)
      conteneur.querySelectorAll("[data-iok]").forEach(i => {
        x.items[+i.dataset.iok].ok = i.checked;
      });
    x.epingle = $("#caseEpinglerNote", conteneur).checked;
    x.rappel = $("#caseRappelNote", conteneur).checked;
    if ($("#rpDate", conteneur)) x.date = $("#rpDate", conteneur).value;
    if ($("#rpGarder", conteneur)) x.garder = $("#rpGarder", conteneur).checked;
    if (conteneur.querySelector("[data-jour-semaine]"))
      x.jours = [...conteneur.querySelectorAll("[data-jour-semaine]")]
        .filter(i => i.checked)
        .map(i => +i.dataset.jourSemaine);
  },
  /* éléments d'une liste à cocher : Entrée en ajoute un, Retour arrière sur un élément vide le retire */
  brancherListe(conteneur, x, refaire) {
    conteneur.querySelectorAll("[data-element-liste]").forEach(
      i =>
        (i.onkeydown = evenement => {
          if (evenement.key === "Enter") {
            evenement.preventDefault();
            const k = +i.dataset.elementListe;
            refaire(() => x.items.splice(k + 1, 0, { texte: "", ok: false }), `[data-element-liste="${k + 1}"]`);
          } else if (evenement.key === "Backspace" && !i.value && x.items.length > 1) {
            evenement.preventDefault();
            const k = +i.dataset.elementListe;
            refaire(() => x.items.splice(k, 1), `[data-element-liste="${Math.max(0, k - 1)}"]`);
          }
        })
    );
    conteneur.querySelectorAll("[data-isup]").forEach(
      i =>
        (i.onclick = () =>
          refaire(() => {
            x.items.splice(+i.dataset.isup, 1);
            if (!x.items.length) x.items.push({ texte: "", ok: false });
          }))
    );
    $("#ntAddI", conteneur)?.addEventListener("click", () =>
      refaire(() => x.items.push({ texte: "", ok: false }), `[data-element-liste="${x.items.length}"]`)
    );
  },
  /* texte ou liste, couleur, rappel visuel (quand, jours, raccourcis) */
  brancherOptions(conteneur, x, liste, refaire) {
    $("#ntMode", conteneur).onclick = () =>
      refaire(() => {
        if (liste) {
          x.texte = x.items
            .map(i => i.texte)
            .filter(Boolean)
            .join("\n");
          x.items = null;
        } else {
          const lignes = String(x.texte || "")
            .split("\n")
            .map(ligne => ligne.replace(/^\s*[-•*]\s*/, "").trim())
            .filter(Boolean);
          x.items = (lignes.length ? lignes : [""]).map(t => ({ texte: t, ok: false }));
          x.texte = "";
        }
      });
    conteneur
      .querySelectorAll("[data-coul]")
      .forEach(pastille => (pastille.onclick = () => refaire(() => (x.couleur = pastille.dataset.coul))));
    $("#caseRappelNote", conteneur).onchange = () =>
      refaire(() => {
        if (x.rappel && !x.quand) x.quand = "date";
      });
    conteneur.querySelectorAll("[data-quand]").forEach(
      bouton =>
        (bouton.onclick = () =>
          refaire(() => {
            x.quand = bouton.dataset.quand;
            if (x.quand === "date" && !x.date) x.date = texteDeLaDate(maintenant());
          }))
    );
    conteneur
      .querySelectorAll("[data-jour-rapide]")
      .forEach(bouton => (bouton.onclick = () => refaire(() => (x.date = bouton.dataset.jourRapide))));
  },
  /* Annuler, Supprimer et Enregistrer */
  brancherActions(conteneur, x, liste, lire) {
    $("#boutonAnnulerNote", conteneur).onclick = () => {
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
        Rappels.sauver(toutes =>
          toutes.splice(
            toutes.findIndex(note => note.id === x.id),
            1
          )
        );
      }
    });
    $("#boutonEnregistrerNote", conteneur).onclick = () => {
      lire();
      x.titre = x.titre.trim();
      if (x.texte) x.texte = x.texte.replace(/\s+$/, "");
      if (liste) x.items = x.items.map(i => ({ texte: i.texte.trim(), ok: !!i.ok })).filter(i => i.texte);
      if (!x.titre && !x.texte?.trim() && !x.items?.length)
        return toast("La note est vide : écrivez un titre, un texte ou un élément de liste.", "warn");
      if (x.rappel && x.quand === "date" && !x.date) return toast("Choisissez le jour du rappel.", "warn");
      if (x.rappel && x.quand === "semaine" && !x.jours?.length)
        return toast("Cochez au moins un jour pour le rappel.", "warn");
      const avant = this.notes().find(note => note.id === x.id),
        /** Dit si deux notes ont le même rappel (quand, date, jours). */
        memoire = (noteA, noteB) =>
          noteA &&
          noteB &&
          noteA.quand === noteB.quand &&
          noteA.date === noteB.date &&
          JSON.stringify(noteA.jours || []) === JSON.stringify(noteB.jours || []);
      const enregistree = {
        id: x.id || "n" + Date.now().toString(36),
        type: "note",
        keep: true,
        titre: x.titre,
        texte: liste ? "" : x.texte || "",
        ...(liste ? { items: x.items } : {}),
        couleur: x.couleur || "",
        epingle: !!x.epingle,
        ...(x.archive ? { archive: true } : {}),
        rappel: !!x.rappel,
        cree: x.cree || new Date().toISOString(),
        modif: new Date().toISOString(),
        quand: x.quand || "date",
        ...(x.quand === "semaine" ? { jours: x.jours } : {}),
        date: x.date || texteDeLaDate(maintenant()),
        ...(x.quand === "date" && x.garder === false ? { garder: false } : {}),
        /* même rappel qu'avant : on garde ce qui a été coché */
        ...(memoire(avant, x) && avant?.fait ? { fait: avant.fait } : {}),
        ...(memoire(avant, x) && avant?.fini ? { fini: true, finiLe: avant.finiLe } : {}),
      };
      Rappels.editer(null);
      Rappels.sauver(toutes => {
        const i = toutes.findIndex(note => note.id === enregistree.id);
        if (i >= 0) toutes[i] = enregistree;
        else toutes.push(enregistree);
      });
      toast(`Note enregistrée${enregistree.rappel ? " · rappel visuel : " + esc(Rappels.resume(enregistree)) : ""}.`);
    };
  },
};

Rappels.declarerOngletNotes(Notes);

export { NT_COULEURS, Notes };
