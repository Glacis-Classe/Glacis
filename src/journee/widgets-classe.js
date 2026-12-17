/* WIDGETS DE L'ACCUEIL, 2e LOT : les outils de la classe (moteur : journee/widgets.js ; styles : journee/widgets.css).
   · Raccourcis : les applis du dossier « Applis » (application Windows) puis les sites enregistrés ; un clic les ouvre ;
   · Notes (l'ancien Post-it, 14 novembre 2026) : les notes de Rappels › Notes sur l'Accueil, une ou plusieurs selon la
     taille, à écrire et modifier ici comme dans les Rappels ; lecture seule en remplacement ;
   · Minuteur : le minuteur de la classe (outils/minuteur.js) : temps qui reste sur un anneau, Démarrer / Pause,
     Recommencer ; en moyen, des durées et « Fin de l'activité » ; un clic sur l'anneau ouvre la fenêtre du minuteur ;
   · Tirage au sort : le tirage équitable du panneau Élèves (eleves/tirage.js : absents, élèves hors tirage, tour de
     chacun, nombre et niveau réglés dans le panneau) ;
   · Métiers : les métiers de la semaine (eleves/metiers.js), en images (eleves/metiers-images.js), absents barrés et remplaçants du jour ; un clic ouvre
     l'onglet Métiers du panneau Élèves ;
   · Rappels : alarmes et notes du jour (entete/rappels.js) ; les notes restent cachées en remplacement, comme dans
     le panneau ; un clic ouvre les Rappels.
   Mis à jour avec l'Accueil (⚓ journee:rendu, chaque seconde quand il est affiché), seulement si leur contenu change.
   L'Accueil s'installe une fois tous les modules chargés (journee/widgets-installer.js).
   Couche : fonctions (journee/), widgets. Emploie le moteur (widgets.js), les pièces jointes, le minuteur, le tirage et
     les métiers (eleves/), les notes et les rappels (entete/), les applis et le socle.
   Données : lit la section « accueil » (par Widgets) et « liens » des préférences ; écrit par les propriétaires (Notes,
     Rappels, Metiers, Tirage, Minuteur).
   Accroches : se déclare auprès du moteur (Widgets.declarer). */

import { Applis } from "../applis/applis.js";
import { Mouv } from "../coeur/animations.js";
import { AppliBureau } from "../coeur/appli-bureau.js";
import { svg } from "../coeur/icones.js";
import { iconeLien, ouvrirLien } from "../coeur/liens-barre.js";
import { $, el, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { vue } from "../coeur/vues.js";
import { absents, eleves, jour } from "../eleves/eleves-et-appel.js";
import { iconeDuMetier, imageDuMetier } from "../eleves/metiers-images.js";
import { DOSSIER_ATTENDU, Metiers } from "../eleves/metiers.js";
import { Tirage } from "../eleves/tirage.js";
import { Notes, NT_COULEURS } from "../entete/notes.js";
import { Rappels } from "../entete/rappels.js";
import { PiecesJointes } from "./pieces-jointes.js";
import { Widgets } from "./widgets.js";
import { Minuteur } from "../outils/minuteur.js";

/* ----- Raccourcis ----- */
const WidgetRaccourcis = {
  cle: "",
  creer() {
    return el("div", { class: "card wgCarte wgRacc" });
  },
  /** Liste les raccourcis à afficher (applis et liens). */
  elements() {
    const applis = AppliBureau.actif
      ? (Applis.liste || []).map(appli => ({
          cle: "a:" + appli.id,
          nom: appli.nom,
          iconeHtml: Applis.iconeAppli(appli),
          ouvrir: bouton => Applis.lancer(appli, bouton),
        }))
      : [];
    const sites = (Prefs.lire().liens || [])
      .filter(lien => lien?.url)
      .map(lien => ({
        cle: "s:" + lien.url,
        nom: lien.nom || lien.url,
        iconeHtml: html`<span class="vignetteAppli apSite">${iconeLien(lien, "iconeSvg iconeLienSiteWeb")}</span>`,
        ouvrir: () => ouvrirLien(lien),
      }));
    return [...applis, ...sites];
  },
  /* les raccourcis : un bouton par site ou appli (icône et nom) */
  grilleHtml(elements) {
    const bouton = (element, i) => {
      const debut = html`<button type="button" class="wgRaccB" data-indice="${i}" title="Ouvrir ${element.nom}">`;
      return html`${debut}${html.brut(element.iconeHtml)}<span>${element.nom}</span></button>`;
    };
    return html`<div class="wgRaccG">${elements.map(bouton)}</div>`;
  },
  /* aucun raccourci : où les ajouter (les applis, seulement dans l'application de bureau) */
  aucunRaccourciHtml() {
    const applis = AppliBureau.actif ? ", les applis par l'écran « Applis »" : "";
    return html`<div class="wgVide">${html.brut(svg("applis"))}<span>Aucun raccourci. Les sites s'ajoutent dans Réglages › Sites internet${applis}.</span></div>`;
  },
  /** Met à jour le widget des raccourcis. */
  maj(force) {
    const carte = Widgets.types.raccourcis._el;
    if (!carte?.isConnected) return;
    if (force && AppliBureau.actif && Store.dir && !this.lu) {
      this.lu = true;
      Applis.lireApplis().then(
        () => this.maj(true),
        () => {}
      );
    }
    const elements = this.elements(),
      cle = elements.map(element => element.cle + element.nom).join("|");
    if (!force && cle === this.cle) return;
    this.cle = cle;
    carte.innerHTML = elements.length ? this.grilleHtml(elements) : this.aucunRaccourciHtml();
    carte
      .querySelectorAll("[data-indice]")
      .forEach(bouton => (bouton.onclick = () => elements[+bouton.dataset.indice].ouvrir(bouton)));
  },
};
Widgets.declarer("raccourcis", 210, {
  nom: "Raccourcis",
  icone: "applis",
  groupe: "classe",
  defaut: "moyen",
  description: "Vos applis et vos sites (ENT, sites de la classe…) à un clic.",
  tailles: { petit: [1, 1], moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetRaccourcis.creer(),
  maj: force => WidgetRaccourcis.maj(force),
});

/* ----- Notes (l'ancien Post-it, 14 novembre 2026) : les notes des Rappels (entete/notes.js) sur l'Accueil ----------
   Une note s'écrit et se modifie ici comme dans Rappels › Notes : c'est la même (reglages/rappels.json). Petit : une
   note ; moyen : deux, côte à côte ; grand : quatre. À toutes les tailles, « ＋ » écrit une nouvelle note et « Ouvrir »
   en remet une autre sur l'Accueil ; une note retirée de l'Accueil reste dans les Rappels. Les notes affichées sont
   notées dans prefs.accueil.notes.ids (sinon : les épinglées, puis les plus récentes). L'ancien texte du post-it
   (prefs.accueil.postit) devient une note au premier affichage. Remplaçant : seulement les notes que l'enseignant a
   posées sur l'Accueil (ou l'ancien post-it), en lecture, sans accès aux autres. */
/* un élément d'une note en liste : sa case à cocher et son texte (en lecture seule si l'Accueil est restreint) */
function elementDeLaListeHtml(item, indice, restreint) {
  const coche = html`<div class="wgNtIt${item.ok ? " ok" : ""}"><input type="checkbox" data-iok="${indice}"${item.ok && html` checked`}${restreint && html` disabled`} aria-label="Fait">`;
  const texte = html`<input type="text" class="wgNtItT champBrut" data-element-liste="${indice}" value="${item.texte}" maxlength="200" placeholder="Élément"${restreint && html` readonly`}></div>`;
  return html`${coche}${texte}`;
}
const WG_NOTE_COUL = "#fff4b8";
const WG_POSTIT_COUL = { jaune: "#fff4b8", rose: "#fbd0dc", bleu: "#cfe6ff", vert: "#d6f2d0" };
/** Le widget Notes de l'Accueil (l'ancien Post-it). */
const WidgetNotes = {
  cle: "",
  brouillon: null,
  attentes: {},
  taille() {
    return Widgets.types.postit._el?.closest(".widgetDeGrille")?.dataset.taille || "petit";
  },
  place(tailleWidget = this.taille()) {
    return { petit: 1, moyen: 2, grand: 4 }[tailleWidget] || 1;
  },
  reglage() {
    return Prefs.lire().accueil?.notes || {};
  },
  /** Applique une modification aux réglages du post-it. */
  regler(fonction) {
    const n = { ids: [], ...this.reglage() };
    fonction(n);
    n.ids = [...new Set(n.ids)].slice(0, 6);
    Widgets.ecrireAccueil({ notes: n });
  },
  toutes() {
    return Notes.notes().filter(note => !note.archive);
  },
  /* l'ancien post-it devient une note (une seule fois) */
  migrer() {
    const prefs = Prefs.lire(),
      postit = prefs.accueil?.postit;
    if (Widgets.restreint() || !postit?.texte?.trim() || postit.migre) return;
    const n = {
      ...Notes.nouvelle(),
      id: "n" + Date.now().toString(36),
      texte: postit.texte,
      couleur: WG_POSTIT_COUL[postit.couleur] || WG_NOTE_COUL,
      cree: new Date().toISOString(),
      modif: new Date().toISOString(),
    };
    Rappels.sauver(liste => liste.push(n));
    Widgets.ecrireAccueil({
      postit: { ...postit, migre: n.id },
      notes: { ...(Prefs.lire().accueil?.notes || {}), ids: [n.id, ...(Prefs.lire().accueil?.notes?.ids || [])] },
    });
  },
  /* en remplacement : seulement les notes posées sur l'Accueil, ou l'ancien post-it pas encore converti en note */
  afficheesEnRemplacement(ids, cap, par) {
    const postit = Prefs.lire().accueil?.postit;
    if (!ids.length && postit?.texte && !postit.migre)
      return [
        { id: "postit", titre: "", texte: postit.texte, couleur: WG_POSTIT_COUL[postit.couleur] || WG_NOTE_COUL },
      ];
    return ids.slice(0, cap).map(id => par.get(id));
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
        noteB.epingle - noteA.epingle ||
        String(noteB.modif || noteB.cree || "").localeCompare(String(noteA.modif || noteA.cree || ""))
    );
    for (const x of recentes) {
      if (ids.length >= cap) break;
      if (!ids.includes(x.id)) ids.push(x.id);
    }
    /* aucune note : une note vide, prête à écrire, comme l'ancien post-it (elle rejoint les Rappels au premier mot) */
    if (!ids.length) {
      this.brouillon ||= { ...Notes.nouvelle(), id: "n" + Date.now().toString(36), couleur: WG_NOTE_COUL };
      par.set(this.brouillon.id, this.brouillon);
      ids = [this.brouillon.id];
    }
    return ids.slice(0, cap).map(id => par.get(id));
  },
  /** Crée le widget des notes. */
  creer() {
    const carte = el("div", { class: "card wgCarte wgNotes" });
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
      clearTimeout(this.attentes[id].t);
      this.attentes[id].f();
    }
    this.attentes = {};
  },
  /* une modification de la note id : le brouillon devient une vraie note dès qu'il a un contenu */
  modifier(id, fonction, tout = false) {
    const nouv = this.brouillon?.id === id && !this.toutes().some(note => note.id === id);
    if (nouv) {
      fonction(this.brouillon);
      if (!(
        this.brouillon.titre?.trim() ||
        this.brouillon.texte?.trim() ||
        this.brouillon.items?.some(i => i.texte?.trim())
      ))
        return;
      const n = { ...this.brouillon, cree: new Date().toISOString(), modif: new Date().toISOString() };
      this.brouillon = null;
      Rappels.sauver(liste => liste.push(n));
      return;
    }
    Rappels.sauver(liste => {
      const x = liste.find(note => note.id === id);
      if (x) {
        fonction(x);
        x.modif = new Date().toISOString();
      }
    });
    if (tout) this.rendre();
  },
  /** Reporte une note à plus tard. */
  plusTard(id, fonction) {
    clearTimeout(this.attentes[id]?.t);
    this.attentes[id] = {
      f: fonction,
      t: setTimeout(() => {
        delete this.attentes[id];
        fonction();
      }, 600),
    };
  },
  /** Crée une nouvelle note. */
  nouvelle() {
    if (Widgets.restreint()) return;
    this.vider();
    this.brouillon = { ...Notes.nouvelle(), id: "n" + Date.now().toString(36), couleur: WG_NOTE_COUL };
    this.regler(n => (n.ids = [this.brouillon.id, ...n.ids]));
    this.rendre();
    $(`.notePostit[data-id="${this.brouillon.id}"] .wgNtTx`, Widgets.types.postit._el)?.focus();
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
    if ($("#p-rappels")) Panneaux.devant($("#p-rappels"));
    else Rappels.ouvrirPanneau();
    Rappels.poserOnglet("notes");
    if (x) Rappels.editer(structuredClone(x));
    Rappels.rendre(true);
  },
  /* petit menu sous un bouton : choisir une note à ouvrir, ou la couleur d'une note */
  menu(bouton, contenu, brancher) {
    let fenetre = $("#wgNtPop");
    if (fenetre?.matches(":popover-open") && fenetre._depuis === bouton) {
      fenetre.hidePopover();
      return;
    }
    if (!fenetre) {
      fenetre = el("div", { id: "wgNtPop", class: "pjPop wgNtPop", popover: "auto" });
      document.body.append(fenetre);
    }
    fenetre._depuis = bouton;
    fenetre.innerHTML = contenu;
    brancher(fenetre);
    fenetre.showPopover();
    PiecesJointes.placer(fenetre, bouton);
    fenetre.querySelector("button")?.focus({ preventScroll: true });
  },
  /* le menu « Ouvrir une note » : une ligne par note (épinglée, sur l'Accueil ou dans les Rappels) */
  notesAOuvrirHtml(liste, aff) {
    if (!liste.length) return html`<p class="small wgNtMenuV">Aucune note pour l'instant.</p>`;
    /* une note : sa couleur, son titre, où elle est affichée */
    const ligne = note => {
      const debut = html`<button type="button" class="choixPieceJointe" data-ouv="${note.id}"><i style="--c:${note.couleur || "var(--rf-papier)"}">`;
      const titre = html`${html.brut(svg(note.items ? "liste" : "notes"))}</i><span><b>${Rappels.libelle(note)}</b>`;
      return html`${debut}${titre}<small>${note.epingle ? "épinglée · " : ""}${aff.has(note.id) ? "sur l'Accueil" : "dans les Rappels"}</small></span></button>`;
    };
    return html`${liste.map(ligne)}`;
  },
  /** Ouvre le menu d'ouverture des notes. */
  menuOuvrir(bouton) {
    const aff = new Set(this.affichees().map(note => note.id)),
      liste = [...this.toutes()].sort(
        (noteA, noteB) =>
          noteB.epingle - noteA.epingle ||
          String(noteB.modif || noteB.cree || "").localeCompare(String(noteA.modif || noteA.cree || ""))
      );
    this.menu(
      bouton,
      html`<div class="wgNtMenuT">Ouvrir une note</div>${this.notesAOuvrirHtml(liste, aff)}
      <button type="button" class="choixPieceJointe" data-ouv-nv><i>${html.brut(svg("ajouter"))}</i><span><b>Nouvelle note</b></span></button>\
<button type="button" class="choixPieceJointe" data-ouv-rap><i>${html.brut(svg("cloche"))}</i><span><b>Toutes les notes</b><small>Rappels › Notes</small></span></button>`,
      note => {
        note.querySelectorAll("[data-ouv]").forEach(
          element =>
            (element.onclick = () => {
              note.hidePopover();
              this.montrer(element.dataset.ouv);
            })
        );
        $("[data-ouv-nv]", note).onclick = () => {
          note.hidePopover();
          this.nouvelle();
        };
        $("[data-ouv-rap]", note).onclick = () => {
          note.hidePopover();
          this.vider();
          if ($("#p-rappels")) Panneaux.devant($("#p-rappels"));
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
      html`<div class="wgNtMenuT">Couleur de la note</div><div class="wgNtCoul">${NT_COULEURS.map(
        ([choixCouleur, nomCouleur]) =>
          html`<button type="button" class="pastilleCouleurNote${(x?.couleur || "") === choixCouleur ? " on" : ""}" data-couleur-note="${choixCouleur}" \
style="--c:${choixCouleur || "#fff"}" title="${nomCouleur}" aria-label="${nomCouleur}"></button>`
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
        ? html`<button type="button" class="wgNtB" data-ret title="Retirer de l'Accueil (la note reste dans les Rappels)" aria-label="Retirer de l'Accueil">${html.brut(svg("fermer"))}</button>`
        : "";
    const couleur = html`<span class="wgNtAct"><button type="button" class="wgNtB" data-coul title="Couleur" aria-label="Couleur de la note">${html.brut(svg("palette"))}</button>`;
    const rappels = html`<button type="button" class="wgNtB" data-rap title="Ouvrir dans les Rappels (rappel visuel, épingle, archive)" aria-label="Ouvrir dans les Rappels">`;
    return html`${couleur}${rappels}${html.brut(svg("crayonEdit"))}</button>${retirerHtml}</span>`;
  },
  /* une note en liste : ses éléments à cocher */
  listeDeLaNoteHtml(x, restreint) {
    return html`<div class="wgNtLi">${x.items.map((item, indice) => elementDeLaListeHtml(item, indice, restreint))}</div>`;
  },
  /* une note en texte : sa zone d'écriture */
  texteDeLaNoteHtml(x, restreint) {
    return html`<textarea class="wgPtTx wgNtTx champBrut" placeholder="Écrire ici…" maxlength="2000" aria-label="Texte de la note"${restreint && html` readonly`}>${x.texte || ""}</textarea>`;
  },
  /** Écrit le contenu d'une note en HTML. */
  carte(x, restreint) {
    const liste = Array.isArray(x.items);
    const corps = liste ? this.listeDeLaNoteHtml(x, restreint) : this.texteDeLaNoteHtml(x, restreint);
    return html`<article class="notePostit" data-id="${x.id}" style="--ntc:${x.couleur || "#fff"}">
      <div class="wgNtH"><input type="text" class="wgNtTi champBrut" value="${x.titre || ""}" placeholder="Titre" maxlength="120" aria-label="Titre de la note"${restreint && html` readonly`}>
        ${restreint ? "" : this.actionsDeLaNoteHtml()}</div>${corps}</article>`;
  },
  /* la barre des notes : Nouvelle note, Ouvrir une note */
  barreHtml() {
    const nouvelle = html`<div class="wgNtBar"><button type="button" class="wgNtB" data-nouvelle-note-ou-alarme title="Nouvelle note" aria-label="Nouvelle note">${html.brut(svg("ajouter"))}</button>`;
    const ouvrir = html`<button type="button" class="wgNtB" data-ouvrir title="Ouvrir une note" aria-label="Ouvrir une note" aria-haspopup="true">${html.brut(svg("liste"))}</button></div>`;
    return html`${nouvelle}${ouvrir}`;
  },
  /* aucune note sur l'Accueil (comment en écrire une, sauf si l'Accueil est restreint) */
  aucuneNoteHtml(restreint) {
    const message = restreint
      ? "Aucune note."
      : "Aucune note : « ＋ » en écrit une ; elle est aussi dans Rappels › Notes.";
    return html`<div class="wgVide">${html.brut(svg("notes"))}<span>${message}</span></div>`;
  },
  /** Branche les gestes sur une note. */
  brancherCarte(zone, x) {
    const id = x.id,
      titre = $(".wgNtTi", zone),
      texteNote = $(".wgNtTx", zone);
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
    $("[data-coul]", zone)?.addEventListener("click", evenement => this.menuCouleur(evenement.currentTarget, id));
    $("[data-rap]", zone)?.addEventListener("click", () => this.dansRappels(id));
    $("[data-ret]", zone)?.addEventListener("click", () => this.retirer(id));
    /* liste à cocher : cocher, écrire, Entrée ajoute un élément, Retour arrière sur un élément vide le retire */
    const items = () =>
      [...zone.querySelectorAll("[data-element-liste]")].map(i => ({
        texte: i.value,
        ok: zone.querySelector(`[data-iok="${i.dataset.elementListe}"]`).checked,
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
        const k = +i.dataset.elementListe;
        if (evenement.key === "Enter") {
          evenement.preventDefault();
          this.vider();
          const liste = items();
          liste.splice(k + 1, 0, { texte: "", ok: false });
          this.modifier(id, n => (n.items = liste), true);
          $(`.notePostit[data-id="${id}"] [data-element-liste="${k + 1}"]`, Widgets.types.postit._el)?.focus();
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
            Widgets.types.postit._el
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
    if (carte.contains(document.activeElement) && document.activeElement.matches("input,textarea")) return;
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
    carte.dataset.nombreNotes = liste.length;
    carte.innerHTML = html`${restreint ? "" : this.barreHtml()}
      ${liste.length ? html`<div class="wgNtG">${liste.map(note => this.carte(note, restreint))}</div>` : this.aucuneNoteHtml(restreint)}`;
    $("[data-nouvelle-note-ou-alarme]", carte)?.addEventListener("click", () => this.nouvelle());
    $("[data-ouvrir]", carte)?.addEventListener("click", evenement => this.menuOuvrir(evenement.currentTarget));
    carte.querySelectorAll(".notePostit").forEach(zone => {
      const x = liste.find(note => note.id === zone.dataset.id);
      if (x && !restreint) this.brancherCarte(zone, x);
    });
  },
};
Widgets.declarer("postit", 220, {
  nom: "Notes",
  icone: "postit",
  groupe: "classe",
  defaut: "petit",
  description:
    "Vos notes des Rappels sur l'Accueil : en écrire une, en ouvrir une ancienne, les modifier ici ou dans Rappels › Notes. Moyen et grand : plusieurs notes.",
  tailles: { petit: [1, 1], moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetNotes.creer(),
  maj: force => WidgetNotes.maj(force),
});

/* ----- Minuteur ----- */
const WidgetMinuteur = {
  cle: "",
  /** Crée le widget du minuteur. */
  creer() {
    const carte = el("div", { class: "card wgCarte wgMin" });
    const disque = html`<button type="button" class="wgMinDisc" title="Ouvrir le minuteur (couleur, son, détacher)"><svg viewBox="0 0 100 100" aria-hidden="true">
        <circle class="wgMinFond" cx="50" cy="50" r="44"/><circle class="wgMinArc" cx="50" cy="50" r="44" pathLength="100"/></svg><b class="wgMinDg"></b></button>
      <div class="wgMinCote">
        <div class="wgMinCtrl"><button type="button" class="btn actionPrincipale wgMinGo"></button>`;
    const recommencer = html`<button type="button" class="btnIc wgMinRaz" title="Recommencer" aria-label="Recommencer">${html.brut(svg("annuler"))}</button></div>
        <div class="wgMinDur">`;
    const durees = [1, 3, 5, 10].map(
      minutes => html`<button type="button" class="btn" data-minutes="${minutes}">${minutes} min</button>`
    );
    const jusquaLaFin = html`<button type="button" class="btn" data-fin title="Jusqu'à la fin de l'activité en cours">\
${html.brut(svg("drapeau", "iconeSvg iconeDansTexte"))}Fin de l'activité</button></div>
      </div>`;
    carte.innerHTML = html`${disque}${recommencer}${durees}${jusquaLaFin}`;
    const apres = suite => () => {
      suite();
      this.maj(true);
    };
    $(".wgMinDisc", carte).onclick = () => Minuteur.ouvrir();
    $(".wgMinGo", carte).onclick = apres(() => Minuteur.marcheArret());
    $(".wgMinRaz", carte).onclick = apres(() => Minuteur.regler(Minuteur.total));
    carte
      .querySelectorAll("[data-minutes]")
      .forEach(bouton => (bouton.onclick = apres(() => Minuteur.regler(+bouton.dataset.minutes * 60000))));
    $("[data-fin]", carte).onclick = apres(() => Minuteur.jusquaFin(false));
    return carte;
  },
  /* le bouton principal : Pause en marche ; sinon Reprendre (minuteur entamé) ou Démarrer */
  boutonHtml(minuteur, reste) {
    if (minuteur.fin) return html`${html.brut(svg("pauseMedia"))}<span>Pause</span>`;
    return html`${html.brut(svg("lectureMedia"))}<span>${reste > 0 && reste < minuteur.total ? "Reprendre" : "Démarrer"}</span>`;
  },
  /** Met à jour le widget du minuteur. */
  maj(force) {
    const carte = Widgets.types.minuteur._el;
    if (!carte?.isConnected) return;
    const minuteur = Minuteur,
      reste = minuteur.fin ? Math.max(0, minuteur.fin - Date.now()) : minuteur.reste,
      secondes = Math.ceil(reste / 1000),
      couleurMinuteur = minuteur.prefs().couleur;
    /* en marche : la prochaine mise à jour tombe juste au changement de seconde (l'Accueil ne se redessine qu'une fois par seconde) */
    clearTimeout(this.suite);
    if (minuteur.fin && vue === "journee") this.suite = setTimeout(() => this.maj(), (reste % 1000 || 1000) + 15);
    const cle = `${secondes}|${!!minuteur.fin}|${minuteur.total}|${couleurMinuteur}`;
    if (!force && cle === this.cle) return;
    this.cle = cle;
    $(".wgMinDg", carte).textContent = `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, "0")}`;
    carte.style.setProperty("--tcol", couleurMinuteur);
    carte.style.setProperty("--p", minuteur.total ? (reste / minuteur.total).toFixed(4) : "0");
    $(".wgMinGo", carte).innerHTML = this.boutonHtml(minuteur, reste);
    carte.classList.toggle("marche", !!minuteur.fin);
    carte.classList.toggle("fini", !minuteur.fin && reste <= 0);
    carte.classList.toggle("alerte", !!minuteur.fin && reste > 0 && reste <= 60000);
  },
};
Widgets.declarer("minuteur", 230, {
  nom: "Minuteur",
  icone: "minuteur",
  groupe: "classe",
  defaut: "petit",
  description: "Le minuteur de la classe : Démarrer, Pause ; en moyen, des durées et « Fin de l'activité ».",
  tailles: { petit: [1, 1], moyen: [2, 1] },
  creer: () => WidgetMinuteur.creer(),
  maj: force => WidgetMinuteur.maj(force),
});

/* ----- Tirage au sort ----- */
const WidgetTirage = {
  enCours: false,
  /** Crée le widget du tirage au sort. */
  creer() {
    const carte = el("div", { class: "card wgCarte wgTir" });
    carte.innerHTML = html`<div class="wgTirRes" aria-live="polite"><span class="wgTirVide">Qui va être choisi ?</span></div>
      <button type="button" class="btn actionPrincipale wgTirGo">${html.brut(svg("de"))}<span>Tirer au sort</span></button>`;
    $(".wgTirGo", carte).onclick = () => this.tirer(carte);
    return carte;
  },
  /* même tirage que le panneau Élèves (tour équitable, absents et élèves hors tirage écartés) ; les prénoms défilent un instant */
  tirer(carte) {
    if (this.enCours) return;
    const { choix, presents } = Tirage.choisir(),
      resultat = $(".wgTirRes", carte);
    Tirage.rendreTags();
    if (!choix.length) {
      resultat.innerHTML = html`<span class="wgTirVide">${eleves().length ? "Personne n'est présent." : "Aucun élève dans la classe : ajoutez-les dans Élèves."}</span>`;
      return;
    }
    /** Termine le tirage. */
    const fin = () => {
      this.enCours = false;
      resultat.classList.remove("defile");
      resultat.innerHTML = html`${choix.map(nom => html`<b>${nom}</b>`)}`;
      if (!Mouv.reduit())
        resultat.animate([{ scale: ".8", opacity: 0.3 }, { scale: "1.06", opacity: 1, offset: 0.6 }, { scale: "1" }], {
          duration: 360,
          easing: Mouv.doux,
        });
    };
    if (Mouv.reduit() || presents.length < 2) return fin();
    this.enCours = true;
    resultat.classList.add("defile");
    let k = 0;
    /** Fait un tour du tirage. */
    const tour = () => {
      resultat.innerHTML = html`<b>${presents[Math.floor(Math.random() * presents.length)]}</b>`;
      if (++k < 12) setTimeout(tour, 45 + k * 10);
      else fin();
    };
    tour();
  },
};
Widgets.declarer("tirage", 240, {
  nom: "Tirage au sort",
  icone: "de",
  groupe: "classe",
  defaut: "petit",
  description: "Le tirage équitable du panneau Élèves : chacun passe à son tour, absents écartés.",
  tailles: { petit: [1, 1], moyen: [2, 1] },
  creer: () => WidgetTirage.creer(),
});

/* ----- Métiers de la semaine ----- */
const WidgetMetiers = {
  cle: "",
  /** Crée le widget des métiers. */
  creer() {
    const carte = el("div", {
      class: "card wgCarte wgMet",
      title: "Les métiers de la semaine : un clic pour les modifier",
    });
    carte.onclick = () => Tirage.ouvrir("metiers");
    return carte;
  },
  /** Met à jour le widget des métiers. */
  maj(force) {
    const carte = Widgets.types.metiers._el;
    if (!carte?.isConnected) return;
    /* nouvelle semaine : même rotation que le panneau ; jamais avant la lecture du dossier de la classe (le tirage
       remplacerait l'historique à son retour), ni si Glacis est ouvert sur un autre poste (les deux tireraient chacun
       leur rotation avant la synchronisation du dossier) : un clic l'attribue ici */
    const autre = Dossier.autrePoste(),
      dossierAttendu = Dossier.enAttente();
    if (!Metiers.data().semaines?.[Metiers.semaine()] && !autre && !dossierAttendu) Metiers.attribuer();
    const donnees = Metiers.data(),
      semaine = donnees.semaines[Metiers.semaine()],
      abs = absents(),
      remplacements = jour().remplacements || {};
    const cle = JSON.stringify([
      donnees.postes,
      semaine || null,
      abs,
      remplacements,
      autre?.poste || "",
      dossierAttendu,
    ]);
    if (!force && cle === this.cle) return;
    this.cle = cle;
    carte.innerHTML = this.contenu(donnees, semaine, dossierAttendu, autre, abs, remplacements);
  },
  /* ce que montre la carte : l'attente des métiers, les métiers, ou l'invitation à en créer */
  contenu(donnees, semaine, dossierAttendu, autre, abs, remplacements) {
    if (!semaine && (dossierAttendu || donnees.postes.length)) return this.htmlEnAttente(dossierAttendu, autre);
    if (donnees.postes.length) return this.htmlDesPostes(donnees.postes, semaine, abs, remplacements);
    return html`<div class="wgVide">${html.brut(svg("eleves"))}<span>Aucun métier : un clic pour en créer.</span></div>`;
  },
  /** La carte quand les métiers de la semaine ne sont pas encore tirés : dossier de la classe pas encore lu, ou
   *  Glacis ouvert aussi sur un autre poste. @param {boolean} dossierAttendu @param {{poste: string}|null} autre
   *  @returns {string} */
  htmlEnAttente(dossierAttendu, autre) {
    const texte = dossierAttendu
      ? DOSSIER_ATTENDU()
      : `Métiers de la semaine à attribuer : Glacis est aussi ouvert sur « ${autre?.poste || "un autre poste"} ». Un clic pour les attribuer ici.`;
    return html`<div class="wgVide">${html.brut(svg("eleves"))}<span>${texte}</span></div>`;
  },
  /* chaque métier, son image et ses élèves de la semaine (absents barrés, suivis de leur remplaçant du jour) */
  htmlDesPostes(postes, semaine, abs, remplacements) {
    /* un élève de la semaine : barré s'il est absent, suivi de son remplaçant du jour */
    const nom = n => (abs.includes(n) ? html`<s>${n}</s>${remplacements[n] && ` ${remplacements[n]}`}` : n);
    const separes = noms => (noms.length ? noms.flatMap((unNom, i) => [i ? ", " : "", nom(unNom)]) : "—");
    /* un métier : son image, son nom, ses élèves */
    const carteDuMetier = poste => {
      const iconeHtml = iconeDuMetier(poste.icone);
      return html`<div class="wgMetC" title="${poste.nom}"><span class="wgMetI${imageDuMetier(poste.icone) ? " wgMetImg" : ""}">${html.brut(iconeHtml)}</span>
      <div class="wgMetTx"><b>${poste.nom}</b><span>${separes(semaine[poste.id] || [])}</span></div></div>`;
    };
    return html`<div class="wgMetG">${postes.map(carteDuMetier)}</div>`;
  },
};
Widgets.declarer("metiers", 250, {
  nom: "Métiers",
  icone: "eleves",
  groupe: "classe",
  defaut: "moyen",
  description: "Les métiers de la semaine, avec les absents et leurs remplaçants du jour.",
  tailles: { moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetMetiers.creer(),
  maj: force => WidgetMetiers.maj(force),
});

/* ----- Rappels du jour ----- */
const WidgetRappels = {
  cle: "",
  /** Crée le widget des rappels. */
  creer() {
    const carte = el("div", { class: "card wgCarte wgRap", title: "Rappels du jour : un clic pour les ouvrir" });
    carte.onclick = () => Rappels.ouvrir();
    return carte;
  },
  /** Met à jour le widget des rappels. */
  maj(force) {
    const carte = Widgets.types.rappels._el;
    if (!carte?.isConnected) return;
    const liste = Rappels.aujourdhui(),
      cle = JSON.stringify(liste.map(rappel => [Rappels.libelle(rappel.x), rappel.e, rappel.x.heure || ""]));
    if (!force && cle === this.cle) return;
    this.cle = cle;
    carte.classList.toggle(
      "sonne",
      liste.some(rappel => rappel.e === "sonne")
    );
    /* un rappel du jour : l'heure d'une alarme (ou le dessin d'une note), puis son texte */
    const ligne = ligne => {
      const heureHtml = ligne.x.type === "alarme" ? Rappels.heure(ligne.x.heure) : html.brut(svg("notes"));
      return html`<li class="${ligne.e}"><span class="h">${heureHtml}</span><span class="t">${Rappels.libelle(ligne.x)}</span></li>`;
    };
    const titre = html`<div class="wgRapT">${html.brut(svg("cloche"))}<b>Rappels du jour</b>${liste.length ? html`<span class="wgRapN">${liste.length}</span>` : ""}</div>`;
    const corps = liste.length
      ? html`<ul class="wgRapL">${liste.map(ligne)}</ul>`
      : html`<div class="wgVide"><span>Rien de prévu aujourd'hui.</span></div>`;
    carte.innerHTML = html`${titre}${corps}`;
  },
};
Widgets.declarer("rappels", 260, {
  nom: "Rappels",
  icone: "cloche",
  groupe: "classe",
  defaut: "moyen",
  description: "Les alarmes et les notes du jour ; celle qui sonne passe en rouge.",
  tailles: { petit: [1, 1], moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetRappels.creer(),
  maj: force => WidgetRappels.maj(force),
});

export { WidgetNotes };
