/* Tableaux, séances enregistrées : un tableau enregistré s'ajoute au menu « Séances » (même nom que dans les rituels),
   avec son nom et sa couleur, à la suite des onglets, dans la barre de menus ; un clic le rouvre tel quel. L'icône
   d'enregistrement et le choix des onglets suivent le menu, comme pour les rituels ; sur le tableau, en haut à droite
   (au bout de la ligne d'options), il ne reste que ↶ ↷ et la corbeille.
   Depuis le 14 novembre 2026, le menu est commun à tous les tableaux : les séances y sont rangées par
   tableau, celui affiché d'abord, présentées comme dans « Lier une séance » de Préparer (journee/seances-liees.js) ; une
   séance d'un autre tableau s'ouvre dans son tableau. Les rituels rangent leurs séances de la même façon
   (rituels/seances.js, qui reprend itemSeance et groupeSeances).
   Couche : fonctions (tableaux/).
   Données : écrit et lit les séances dans le dossier de la classe, Documents › tableaux (un fichier .tableau.json chacune,
     par Store.ecrire) ; la liste des boutons dans les préférences, section « tableauPages » (par Prefs).
   Accroches : écoute « tableau:rendu » (le menu suit le tableau affiché).
   Pourquoi ainsi : rendre() (177 lignes) est coupé en une fonction par élément de la barre
     (ligne, bouton, actions, fenêtre du menu, contenu), créés dans le même ordre qu'avant. */
import { AccesRapides } from "../coeur/acces-rapides.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { DOSSIER_NOM } from "../coeur/edition.js";
import { DOCK_ICONES, tuileOutil } from "../coeur/icones-outils.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { ongletsDeuxRangs } from "../coeur/onglets.js";
import { $, el, esc, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { maintenant, MOIS } from "../coeur/temps.js";
import { HistoTab } from "./historique.js";
import { Tableau, TYPES_TAB } from "./tableaux.js";

/* le bouton du menu à atteindre : le premier (Début), le dernier (Fin), le suivant ou le précédent (en boucle) */
function boutonVise(touche, i, nombre) {
  if (touche === "Home") return 0;
  if (touche === "End") return nombre - 1;
  return (i + (touche === "ArrowDown" ? 1 : -1) + nombre) % nombre;
}

/* le jour du mois, écrit « 1er » le premier jour */
function jourEcrit(date) {
  return date.getDate() === 1 ? "1er" : date.getDate();
}

/** Couleurs proposées pour une séance enregistrée (tableaux et rituels). */
const PAGES_COUL = ["#2f6fd6", "#2a8f51", "#d23b3b", "#e0761e", "#7048c2", "#d1497b", "#0f8a8a", "#5a6470"];
/* une séance d'un menu « Séances » (tableaux, rituels) : une tuile de sa couleur, son nom, une précision ; le crayon et la
   corbeille. k : les attributs d'ouverture, de modification et de suppression (data-pg, data-pe, data-ps…) */
/** Une séance d'un menu « Séances » (tableaux, rituels), en HTML : sa tuile, son nom, une précision, le crayon et la
 *  corbeille. @param {object} x séance (id, nom, couleur) @param {string[]} k attributs d'ouverture, de modification
 *  et de suppression (sans « data- ») @param {string} icone @param {string} detail @returns {string} */
function itemSeance(x, k, icone, detail) {
  const teinte = PAGES_COUL.includes(x.couleur) ? x.couleur : PAGES_COUL[0];
  // les noms des attributs d'ouverture, de modification et de suppression viennent du code (« data-pg »…)
  const [ouvrirHtml, modifierHtml, supprimerHtml] = k.map(attribut => `data-${attribut}`);
  const { id, nom } = x;
  const ouvrir = html`<button class="rsOuvrir" ${html.brut(ouvrirHtml)}="${id}" title="Ouvrir « ${nom} »"
    ><i class="rsTuile">${html.brut(svg(icone))}</i><span><b>${nom}</b>${detail ? html`<small>${detail}</small>` : ""}</span></button>`;
  const modifier = html`<button class="rsGerer" ${html.brut(modifierHtml)}="${id}" title="Renommer, changer la couleur, remplacer"
    aria-label="Modifier la séance ${nom}">${html.brut(svg("crayon"))}</button>`;
  const supprimer = html`<button class="rsGerer rsSup" ${html.brut(supprimerHtml)}="${id}" title="Supprimer ${nom}"
    aria-label="Supprimer la séance ${nom}">${html.brut(svg("corbeille"))}</button>`;
  return html`<div class="rsItem" style="--pc:${teinte}">${ouvrir}${modifier}${supprimer}</div>`;
}
/* un groupe de séances : son titre (avec un pictogramme) et, pour le tableau ou le niveau affiché, une marque */
/** Un groupe de séances du menu, en HTML : titre, pictogramme, marque du tableau ou du niveau affiché. @param
 *  {string} titre @param {string} icone @param {string} marque @param {string} items HTML des séances @returns
 *  {string} */
function groupeSeances(titre, icone, marque, items) {
  return html`<section class="rsGroupe${marque ? " courant" : ""}"><h4>${html.brut(svg(icone))}<span>${titre}</span>${marque ? html`<em>${marque}</em>` : ""}</h4><div
    class="rsListe">${items}</div></section>`;
}
/* pictogramme de chaque tableau, pour les titres des groupes du menu « Séances » */
const ICONES_TYPES_TAB = {
  blanc: "tableau",
  lignes: "lignages",
  maths: "numer",
  ops: "operations",
  geometrie: "geometrie",
  lecture: "livre",
};
/** Les séances enregistrées des tableaux : menu « Séances », enregistrement, ouverture, modification, suppression. */
const PagesTab = {
  seancesRetrouvees: false,
  liste() {
    return Prefs.lire().tableauPages || [];
  },
  ecrireListe(liste) {
    Prefs.ecrire({ tableauPages: liste });
  },
  fichier: nom => nom.trim().replace(/[\\/:*?"<>|]+/g, "-") + ".tableau.json",
  /* les séances enregistrées avant cette version (ou copiées à la main) rejoignent le menu */
  async retrouver() {
    if (this.seancesRetrouvees || !Store.dir) return;
    this.seancesRetrouvees = true;
    let donnees;
    try {
      donnees = await Store.sousDossier(["documents", "tableaux"], false);
    } catch {
      return;
    }
    const liste = this.liste(),
      connus = new Set(liste.map(page => page.fichier));
    let n = 0;
    for await (const [nom, h] of donnees.entries()) {
      if (!/\.tableau\.json$/i.test(nom) || nom.startsWith(".") || connus.has(nom)) continue;
      try {
        const data = JSON.parse(await (await h.getFile()).text());
        if (!TYPES_TAB[data.type]) continue;
        liste.push({
          id: "p" + Math.random().toString(36).slice(2, 8),
          nom: nom.replace(/\.tableau\.json$/i, ""),
          couleur: PAGES_COUL[liste.length % PAGES_COUL.length],
          type: data.type,
          fichier: nom,
          date: data.date,
        });
        n++;
      } catch (e) {
        JournalErreurs.rattrapee(e, "séance de tableau illisible : " + nom);
      }
    }
    if (n) {
      this.ecrireListe(liste);
      this.rendre();
    }
  },
  /* le menu « Séances » du tableau affiché (comme celui des rituels) : dans la barre de menus, à la suite des onglets ;
     puis l'enregistrement et le choix des onglets ; ↶ ↷ et la corbeille rouge : sur le tableau, au bout de la ligne d'options ;
     chaque tableau a ses pages */
  rendre() {
    const boutonVue = $("#vueDesTableaux");
    if (!boutonVue || boutonVue.classList.contains("hidden")) return;
    ongletsDeuxRangs(boutonVue);
    const rang = AccesRapides.rang("vueDesTableaux"),
      options = $(":scope > .tbBar2", boutonVue);
    if (!rang || !options) return;
    const type = Tableau.prefs().type,
      liste = this.liste().filter(page => TYPES_TAB[page.type]);
    const ligne = this.ligneSeances(rang),
      droite = this.droiteTableau(options),
      menu = this.boutonMenu(rang, ligne),
      actions = this.actionsSeances(ligne);
    /* ↶ ↷ et la corbeille rouge (tableaux/historique.js) : seuls sur le tableau, en haut à droite, au même endroit sur chaque tableau */
    if (!$(".tbHisto", droite)) {
      droite.insertAdjacentHTML("beforeend", HistoTab.barreHtml());
      HistoTab.brancher(droite);
    }
    this.boutonsActions(actions);
    const gear = $("#tbGear", rang) || $("#tbGear", boutonVue);
    if (gear && gear.parentElement !== actions) actions.append(gear);
    const aide = $("#tbAide", rang) || $("#tbAide", boutonVue);
    if (aide && aide.parentElement !== actions) actions.append(aide);
    const popover = this.fenetreMenu(rang, ligne, menu);
    this.remplirMenu(menu, popover, liste, type);
    if (!this._resize) {
      this._resize = true;
      addEventListener("resize", () => {
        if ($("#tbPgPop")?.matches(":popover-open")) this.placerMenu();
      });
    }
    this.retrouver();
  },
  /* la ligne de la barre de menus qui porte « Séances » et ses actions */
  ligneSeances(rang) {
    let ligne = $("#tbPgBarre", rang);
    if (!ligne) {
      ligne = el("div", { id: "tbPgBarre", class: "rsBarre tbPgBarre" });
      rang.append(ligne);
    }
    return ligne;
  },
  /* au bout de la ligne d'options du tableau : la place de ↶ ↷ et de la corbeille */
  droiteTableau(options) {
    let droite = $("#tbPgDroite", options);
    if (!droite) {
      droite = el("div", { id: "tbPgDroite", class: "tbPgDroite" });
      options.append(droite);
      options.classList.remove("vide");
    }
    return droite;
  },
  /* le bouton « Séances » ; ↓ ouvre le menu et va à la première séance */
  boutonMenu(rang, ligne) {
    let menu = $("#tbPgMenu", rang);
    if (!menu) {
      menu = el("button", {
        id: "tbPgMenu",
        class: "btn rsMenuB",
        type: "button",
        "aria-haspopup": "dialog",
        "aria-controls": "tbPgPop",
        "aria-expanded": "false",
        popovertarget: "tbPgPop",
      });
      ligne.append(menu);
      menu.onclick = () => this.placerMenu();
      menu.onkeydown = e => {
        e.stopPropagation();
        if (e.key === "ArrowDown") {
          e.preventDefault();
          this.placerMenu();
          const popover = $("#tbPgPop");
          if (!popover.matches(":popover-open")) popover.showPopover();
          popover.querySelector("[data-pg]")?.focus();
        }
      };
    }
    return menu;
  },
  /* l'enregistrement, l'impression (ou PDF) et le choix des onglets : dans la barre de menus, à côté de « Séances », comme pour les rituels
   */
  actionsSeances(ligne) {
    let actions = $("#tbPgActions", ligne);
    if (!actions) {
      actions = el("div", { id: "tbPgActions", class: "rsActions" });
      actions.addEventListener("keydown", e => e.stopPropagation());
      ligne.append(actions);
    }
    return actions;
  },
  /* « Enregistrer cette séance » et « Imprimer », une seule fois chacun */
  boutonsActions(actions) {
    if (!$("#tbPgSauver", actions)) {
      const bouton = el(
        "button",
        {
          id: "tbPgSauver",
          type: "button",
          title: "Enregistrer cette séance : elle s'ajoute au menu « Séances » de ce tableau",
          "aria-label": "Enregistrer cette séance",
        },
        tuileOutil(DOCK_ICONES.enregistrer)
      );
      bouton.onclick = () => {
        this.fermerMenu();
        this.enregistrer();
      };
      actions.append(bouton);
    }
    if (!$("#tbImprimer", actions)) {
      const bouton = el(
        "button",
        {
          id: "tbImprimer",
          type: "button",
          title:
            "Imprimer ce tableau ou l'enregistrer en PDF (dans la fenêtre d'impression : « Enregistrer au format PDF »)",
          "aria-label": "Imprimer ou enregistrer en PDF",
        },
        tuileOutil(DOCK_ICONES.imprimer)
      );
      bouton.onclick = () => {
        this.fermerMenu();
        Tableau.imprimer();
      };
      actions.append(bouton);
    }
  },
  /* la fenêtre du menu (popover) : flèches, début, fin pour aller d'une séance à l'autre, Échap pour la fermer */
  fenetreMenu(rang, ligne, menu) {
    let popover = $("#tbPgPop", rang);
    if (!popover) {
      popover = el("div", {
        id: "tbPgPop",
        class: "rsPop",
        popover: "auto",
        role: "dialog",
        "aria-label": "Séances enregistrées",
      });
      ligne.append(popover);
      popover.addEventListener("toggle", () =>
        menu.setAttribute("aria-expanded", String(popover.matches(":popover-open")))
      );
      popover.addEventListener("keydown", e => {
        e.stopPropagation();
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
          const boutons = [...popover.querySelectorAll("button")],
            i = boutons.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
          if (!boutons.length) return;
          e.preventDefault();
          boutons[boutonVise(e.key, i, boutons.length)].focus();
        }
        if (e.key === "Escape") {
          e.preventDefault();
          this.fermerMenu();
          menu.focus();
        }
      });
    }
    return popover;
  },
  /* le contenu du menu : les séances rangées par tableau, celui affiché d'abord, puis dans l'ordre des onglets */
  remplirMenu(menu, popover, liste, type) {
    menu.innerHTML = html`${html.brut(svg("fichier"))}<span>Séances</span><span class="rsCompte">${liste.length}</span><svg class="rsChevron"
      viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>`;
    menu.title = "Séances enregistrées des tableaux, rangées par tableau";
    /** Dit quand la séance a été enregistrée. */
    const quand = x => {
      const dateSeance = x.date ? new Date(x.date) : null;
      return dateSeance && !isNaN(+dateSeance)
        ? `${jourEcrit(dateSeance)} ${MOIS[dateSeance.getMonth()]} ${dateSeance.getFullYear()}`
        : "";
    };
    /* rangées par tableau : celui affiché d'abord, puis dans l'ordre des onglets */
    const types = [type, ...Object.keys(TYPES_TAB).filter(cle => cle !== type)].filter(type =>
      liste.some(page => page.type === type)
    );
    popover.innerHTML = html`<div class="rsPopTitre">Séances des tableaux</div>${
      liste.length
        ? types.map(typeOnglet =>
            groupeSeances(
              TYPES_TAB[typeOnglet],
              ICONES_TYPES_TAB[typeOnglet] || "tableau",
              typeOnglet === type ? "affiché" : "",
              liste
                .filter(page => page.type === typeOnglet)
                .map(page => itemSeance(page, ["pg", "pe", "ps"], "tableau", quand(page)))
            )
          )
        : html`<p class="rsVide">Aucune séance enregistrée. Utilisez l'icône d'enregistrement à droite pour garder le tableau affiché.</p>`
    }`;
    popover.querySelectorAll("[data-pg]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.fermerMenu();
          this.ouvrir(bouton.dataset.pg);
        })
    );
    popover.querySelectorAll("[data-pe]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.fermerMenu();
          this.modifier(bouton.dataset.pe);
        })
    );
    popover.querySelectorAll("[data-ps]").forEach(bouton => (bouton.onclick = () => this.supprimer(bouton.dataset.ps)));
  },
  fermerMenu() {
    const popover = $("#tbPgPop");
    if (popover?.matches(":popover-open")) popover.hidePopover();
  },
  /** Place le menu sous le bouton des pages. */
  placerMenu() {
    const bouton = $("#tbPgMenu"),
      popover = $("#tbPgPop");
    if (!bouton || !popover) return;
    const rect = bouton.getBoundingClientRect(),
      larg = Math.min(27 * parseFloat(getComputedStyle(document.documentElement).fontSize), innerWidth - 32);
    popover.style.width = larg + "px";
    popover.style.left = Math.max(16, Math.min(rect.left, innerWidth - larg - 16)) + "px";
    popover.style.top = rect.bottom + 8 + "px";
    popover.style.maxHeight = Math.max(160, Math.min(560, innerHeight - rect.bottom - 24)) + "px";
  },
  /** Supprime une page enregistrée. */
  async supprimer(id) {
    const liste = this.liste(),
      x = liste.find(seance => seance.id === id);
    if (!x) return;
    this.fermerMenu();
    if (!(await Dialogue.confirmer(`Supprimer la séance « ${esc(x.nom)} » ?`, { ok: "Supprimer", danger: true })))
      return;
    this.ecrireListe(liste.filter(seance => seance.id !== id));
    // le fichier de la séance peut manquer déjà (ou le dossier être inaccessible) : la séance sort de la liste, rien d'autre à défaire
    await Store.sousDossier(["documents", "tableaux"], false)
      .then(dossier => dossier.removeEntry(x.fichier))
      .catch(() => undefined);
    this.rendre();
    toast("Séance supprimée.");
  },
  /** Les réglages à enregistrer pour l'écran en cours. */
  donnees() {
    const prefs = Tableau.prefs(),
      calque = Tableau.calques[prefs.type];
    return {
      version: 1,
      type: prefs.type,
      prefs,
      cases: Tableau.etatCases(),
      bande: [...document.querySelectorAll("#tbFond .bandeNumeriqueCase")]
        .map((bouton, i) => (bouton.classList.contains("on") ? i : -1))
        .filter(i => i >= 0),
      dessin: calque && calque.width ? calque.toDataURL("image/png") : null,
      date: maintenant().toISOString(),
    };
  },
  /** La fenêtre : nom + couleur (et, pour une page existante, remplacer / supprimer)
   @param {{ titre: string, nom: string, couleur: string, existe?: boolean }} options */
  async fenetre({ titre, nom, couleur, existe }) {
    return Dialogue.ouvrir(
      `<h3>${esc(titre)}</h3>
      <label>Nom de la séance <input type="text" id="nomSeanceEnregistree" value="${esc(nom)}" maxlength="40" style="width:100%"></label>
      <div class="pgCoul"><span class="small">Couleur du ` +
        `bouton</span>${PAGES_COUL.map(
          teinte =>
            `<button class="pastilleCouleurPage${teinte === couleur ? " on" : ""}" ` +
            `data-couleur-choix="${teinte}" style="background:${teinte}" title="${teinte}"></button>`
        ).join("")}</div>
      ${
        existe
          ? `<p class="small">« Remplacer » enregistre le ` + `tableau affiché à la place de cette séance.</p>`
          : `<p class="small">La séance s'ajoute au menu ` +
            `« Séances » de ce tableau ; un clic la rouvre telle quelle (cases, bande, dessins).</p>`
      }
      <div class="boutonsDialogue">${
        existe
          ? `<button class="btn" data-sup style="color:#b3261e">Supprimer</button>` +
            `<span style="flex:1"></span><button class="btn" data-rem>Remplacer par le tableau affiché</button>`
          : ""
      }
        <button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>${existe ? "Enregistrer" : "Enregistrer la séance"}</button></div>`,
      (dialogue, fermer) => {
        let teinte = couleur;
        dialogue.addEventListener("keydown", evenement => {
          evenement.stopPropagation();
          if (evenement.key === "Enter") $("[data-ok]", dialogue).click();
        });
        dialogue.querySelectorAll("[data-couleur-choix]").forEach(
          bouton =>
            (bouton.onclick = () => {
              teinte = bouton.dataset.couleurChoix;
              dialogue
                .querySelectorAll("[data-couleur-choix]")
                .forEach(element => element.classList.toggle("on", element === bouton));
            })
        );
        /** Ferme la fenêtre en renvoyant l'action choisie. */
        const valeur = action => {
          const n = $("#nomSeanceEnregistree", dialogue).value.trim();
          if (!n && action !== "sup") return toast("Donnez un nom à la séance.", "warn");
          fermer({ nom: n, couleur: teinte, action });
        };
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        $("[data-ok]", dialogue).onclick = () => valeur("ok");
        $("[data-sup]", dialogue)?.addEventListener("click", () => valeur("sup"));
        $("[data-rem]", dialogue)?.addEventListener("click", () => valeur("rem"));
        setTimeout(() => {
          $("#nomSeanceEnregistree", dialogue).focus();
          $("#nomSeanceEnregistree", dialogue).select();
        }, 30);
      }
    );
  },
  /** Enregistre l'écran en cours comme séance. */
  async enregistrer() {
    if (!Store.dir)
      return toast("Connectez le dossier « " + DOSSIER_NOM + " » (Réglages) pour enregistrer une séance.", "warn");
    const prefs = Tableau.prefs(),
      instant = maintenant(),
      liste = this.liste();
    const reponse = await this.fenetre({
      titre: "Enregistrer cette séance",
      nom: `${TYPES_TAB[prefs.type]} ${instant.getDate()} ${MOIS[instant.getMonth()]}`,
      couleur: PAGES_COUL[liste.filter(page => page.type === prefs.type).length % PAGES_COUL.length],
    });
    if (!reponse) return;
    let fichier = this.fichier(reponse.nom),
      k = 2;
    while (liste.some(page => page.fichier === fichier)) fichier = this.fichier(`${reponse.nom} (${k++})`);
    try {
      await Store.ecrire("documents/tableaux/" + fichier, JSON.stringify(this.donnees()));
    } catch (e) {
      return toast("Enregistrement impossible : " + esc(e.message), "warn");
    }
    liste.push({
      id: "p" + Date.now().toString(36),
      nom: reponse.nom,
      couleur: reponse.couleur,
      type: prefs.type,
      fichier,
      date: instant.toISOString(),
    });
    this.ecrireListe(liste);
    this.rendre();
    toast(`Séance enregistrée : « ${esc(reponse.nom)} » est dans le menu « Séances ».`);
  },
  /** Ouvre une séance enregistrée. */
  async ouvrir(id) {
    const x = this.liste().find(seance => seance.id === id);
    if (!x) return;
    const texte = await Store.lire("documents/tableaux/" + x.fichier);
    if (!texte)
      return toast(
        `Séance introuvable dans Documents › tableaux (${esc(x.fichier)}). Elle a peut-être été déplacée ou supprimée.`,
        "warn"
      );
    try {
      const data = JSON.parse(texte);
      data.prefs = { blanc: { elements: [] }, lignesEl: { elements: [] }, ...(data.prefs || {}) };
      Tableau.restaurer(data);
    } catch {
      toast("Cette séance n'a pas pu être lue.", "warn");
    }
  },
  /** Modifie le nom ou la couleur d'une séance enregistrée. */
  async modifier(id) {
    const liste = this.liste(),
      x = liste.find(seance => seance.id === id);
    if (!x) return;
    const reponse = await this.fenetre({ titre: "Séance enregistrée", nom: x.nom, couleur: x.couleur, existe: true });
    if (!reponse) return;
    if (reponse.action === "sup") return this.supprimer(id);
    if (reponse.action === "rem") {
      if (Tableau.prefs().type !== x.type) return toast("Affichez d'abord le bon tableau.", "warn");
      try {
        await Store.ecrire("documents/tableaux/" + x.fichier, JSON.stringify(this.donnees()));
        toast(`« ${esc(x.nom)} » remplacée par le tableau affiché.`);
      } catch (e) {
        return toast("Enregistrement impossible : " + esc(e.message), "warn");
      }
    }
    x.nom = reponse.nom;
    x.couleur = reponse.couleur;
    this.ecrireListe(liste);
    this.rendre();
  },
};
/* la barre des pages d'abord : l'historique, l'encre et les onglets se posent ensuite (comme avant l'arrivée des pages enregistrées) */
Crochets.sur("tableau:rendu", () => PagesTab.rendre(), { ordre: -1 });
/* le bouton « Enregistrer » et le raccourci du tableau passent par Tableau.enregistrer() */
Tableau.declarerPartie({
  /* enregistrer une page du tableau : voir tableaux/pages-enregistrees.js */
  enregistrer() {
    return PagesTab.enregistrer();
  },
});

export { PAGES_COUL, itemSeance, groupeSeances, PagesTab };
