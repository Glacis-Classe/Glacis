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
     sous un nom encore libre : coeur/ranger-sans-remplacer.js) ; la liste des boutons dans les préférences, section
     « tableauPages » (par Prefs).
   Accroches : écoute « tableau:rendu » (le menu suit le tableau affiché).
   Pourquoi ainsi : rendre() (177 lignes) est coupé en une fonction par élément de la barre
     (ligne, bouton, actions, fenêtre du menu, contenu), créés dans le même ordre qu'avant. */
import { AccesRapides } from "../coeur/acces-rapides.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { DOSSIER_NOM } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { nomDeFichierSur } from "../coeur/noms-de-fichiers.js";
import { ongletsDeuxRangs } from "../coeur/onglets.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { raisonDeLaPanne } from "../coeur/pannes-du-dossier.js";
import { Prefs } from "../coeur/preferences.js";
import { rangerSansRemplacer } from "../coeur/ranger-sans-remplacer.js";
import { Store } from "../coeur/stockage.js";
import { maintenant, MOIS } from "../coeur/temps.js";
import { HistoTab } from "./historique.js";
import {
  actionsDesSeances,
  boutonDuMenu,
  boutonsDesActions,
  droiteDuTableau,
  fenetreDuMenu,
  ligneDesSeances,
} from "./pages-enregistrees-barre.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { Tableau, TYPES_TAB } from "./tableaux.js";

/* le texte du bouton qui supprime une séance enregistrée */
const COULEURS_DES_SEANCES = Object.freeze({ supprimer: "#b3261e" });

/** Une séance enregistrée, telle que le menu « Séances » la liste (prefs.tableauPages).
 *  @typedef {{id: string, nom: string, couleur: string, type: string, fichier: string, date?: string}} SeanceEnregistree */
/** La réponse de la fenêtre d'une séance : le nom, la couleur et l'action choisie (« ok », « sup » ou « rem »).
 *  @typedef {{nom: string, couleur: string, action: string}} ChoixDeSeance */
/** Ce que l'enregistrement d'un tableau garde : réglages, cases, bande, dessin et date.
 *  @typedef {{version: number, type: string, prefs: import("./tableaux.js").ReglagesDuTableau, cases: string[], bande: number[], dessin: string | null, date: string}} DonneesDeSeance */
/** Les membres des séances enregistrées (chacun est décrit plus bas, à sa place).
 *  @typedef {{seancesRetrouvees: boolean, _resize?: boolean, liste: () => SeanceEnregistree[],
 *    ecrireListe: (liste: SeanceEnregistree[]) => void, fichier: (nom: string) => string, retrouver: () => Promise<void>,
 *    rendre: () => void, remplirMenu: (menu: HTMLElement, popover: HTMLElement, liste: SeanceEnregistree[], type: string) => void,
 *    fermerMenu: () => void, placerMenu: () => void, supprimer: (id: string) => Promise<void>,
 *    donnees: () => DonneesDeSeance,
 *    fenetre: (options: {titre: string, nom: string, couleur: string, existe?: boolean}) => Promise<ChoixDeSeance | null>,
 *    enregistrer: () => Promise<void>, ouvrir: (id: string) => Promise<void>,
 *    modifier: (id: string) => Promise<void>}} MembresDesPages */

/** Les noms des tableaux, par type (blanc, lignes, maths…). @type {Record<string, string>} */
const NOMS_DES_TABLEAUX = TYPES_TAB;

/** Le jour du mois, écrit « 1er » le premier jour. @param {Date} date @returns {string | number} */
function jourEcrit(date) {
  return date.getDate() === 1 ? "1er" : date.getDate();
}

/** Couleurs proposées pour une séance enregistrée (tableaux et rituels). */
const PAGES_COUL = [
  COULEURS_TABLEAUX.bleu,
  COULEURS_TABLEAUX.vert,
  COULEURS_TABLEAUX.rouge,
  COULEURS_TABLEAUX.orange,
  COULEURS_TABLEAUX.violet,
  COULEURS_TABLEAUX.rose,
  "#0f8a8a", // sarcelle
  "#5a6470", // ardoise
];
/* une séance d'un menu « Séances » (tableaux, rituels) : une tuile de sa couleur, son nom, une précision ; le crayon et la
   corbeille. attributs : les attributs d'ouverture, de modification et de suppression (data-ouvrir-page, data-modifier-page, data-supprimer-page…) */
/** Une séance d'un menu « Séances » (tableaux, rituels), en HTML : sa tuile, son nom, une précision, le crayon et la
 *  corbeille. @param {{id: string, nom: string, couleur?: string}} x séance (id, nom, couleur ; une séance de rituel n'en a pas)
 *  @param {string[]} attributs les attributs d'ouverture, de modification et de suppression (sans « data- »)
 *  @param {string} icone @param {string} detail @returns {string} */
function itemSeance(x, attributs, icone, detail) {
  const teinte = x.couleur && PAGES_COUL.includes(x.couleur) ? x.couleur : PAGES_COUL[0];
  // les noms des attributs d'ouverture, de modification et de suppression viennent du code (« data-ouvrir-page »…)
  const [ouvrirHtml, modifierHtml, supprimerHtml] = attributs.map(attribut => `data-${attribut}`);
  const { id, nom } = x;
  const ouvrir = html`<button class="seanceOuvrir" ${html.brut(ouvrirHtml)}="${id}" title="Ouvrir « ${nom} »"
    ><i class="seanceTuile">${svg(icone)}</i><span><b>${nom}</b>${detail ? html`<small>${detail}</small>` : ""}</span></button>`;
  const modifier = html`<button class="seanceGerer" ${html.brut(modifierHtml)}="${id}" title="Renommer, changer la couleur, remplacer"
    aria-label="Modifier la séance ${nom}">${svg("crayon")}</button>`;
  const supprimer = html`<button class="seanceGerer seanceSupprimer" ${html.brut(supprimerHtml)}="${id}" title="Supprimer ${nom}"
    aria-label="Supprimer la séance ${nom}">${svg("corbeille")}</button>`;
  return html`<div class="seanceElement" style="--pc:${teinte}">${ouvrir}${modifier}${supprimer}</div>`;
}
/* un groupe de séances : son titre (avec un pictogramme) et, pour le tableau ou le niveau affiché, une marque */
/** Un groupe de séances du menu, en HTML : titre, pictogramme, marque du tableau ou du niveau affiché. @param
 *  {string} titre @param {string} icone @param {string} marque @param {string | string[]} items HTML des séances @returns
 *  {string} */
function groupeSeances(titre, icone, marque, items) {
  return html`<section class="seancesGroupe${marque ? " courant" : ""}"><h4>${svg(icone)}<span>${titre}</span>${marque ? html`<em>${marque}</em>` : ""}</h4><div
    class="seancesListe">${items}</div></section>`;
}
/** Le pictogramme de chaque tableau, pour les titres des groupes du menu « Séances ». @type {Record<string, string>} */
const ICONES_TYPES_TAB = {
  blanc: "tableau",
  lignes: "lignages",
  maths: "numer",
  ops: "operations",
  geometrie: "geometrie",
  lecture: "livre",
};
/** Les séances enregistrées des tableaux : menu « Séances », enregistrement, ouverture, modification, suppression.
 *  @type {MembresDesPages & ThisType<MembresDesPages>} */
const PagesTab = {
  seancesRetrouvees: false,
  /** Une liste neuve à chaque appel. Un fichier que deux postes ont retrouvé chacun de son côté n'y est qu'une fois. */
  liste() {
    const liste = Prefs.lire().tableauPages || [];
    return liste.filter(
      (/** @type {SeanceEnregistree} */ page, /** @type {number} */ rang) =>
        liste.findIndex((/** @type {SeanceEnregistree} */ autre) => autre.fichier === page.fichier) === rang
    );
  },
  ecrireListe(liste) {
    Prefs.ecrire({ tableauPages: liste });
  },
  fichier: nom => nomDeFichierSur(nom, "Séance") + ".tableau.json",
  /** Les séances enregistrées avant cette version (ou copiées à la main) rejoignent le menu. */
  async retrouver() {
    if (this.seancesRetrouvees || !Store.dir) return;
    this.seancesRetrouvees = true;
    /** @type {DossierDeLaClasse} */
    let donnees;
    try {
      donnees = await Store.sousDossier(["documents", "tableaux"], false);
    } catch {
      return;
    }
    const connus = new Set(this.liste().map(page => page.fichier)),
      /** @type {SeanceEnregistree[]} */
      retrouvees = [];
    for await (const [nom, poignee] of donnees.entries()) {
      if (!/\.tableau\.json$/i.test(nom) || nom.startsWith(".") || connus.has(nom)) continue;
      try {
        const data = JSON.parse(await (await /** @type {FichierDeLaClasse} */ (poignee).getFile()).text());
        if (!NOMS_DES_TABLEAUX[data.type]) continue;
        retrouvees.push({
          id: "p" + Math.random().toString(36).slice(2, 8),
          nom: nom.replace(/\.tableau\.json$/i, ""),
          couleur: PAGES_COUL[(connus.size + retrouvees.length) % PAGES_COUL.length],
          type: data.type,
          fichier: nom,
          date: data.date,
        });
      } catch (e) {
        JournalErreurs.rattrapee(e, "séance de tableau illisible : " + nom);
      }
    }
    // la liste a pu changer pendant la lecture (une séance enregistrée, un autre poste) : liste() écarte ce qui y est déjà
    if (retrouvees.length) {
      this.ecrireListe([...this.liste(), ...retrouvees]);
      this.rendre();
    }
  },
  /** Le menu « Séances » du tableau affiché (comme celui des rituels) : dans la barre de menus, à la suite des onglets ;
     puis l'enregistrement et le choix des onglets ; ↶ ↷ et la corbeille rouge : sur le tableau, au bout de la ligne d'options ;
     chaque tableau a ses pages. */
  rendre() {
    const boutonVue = $("#vueDesTableaux");
    if (!boutonVue || boutonVue.classList.contains("hidden")) return;
    ongletsDeuxRangs(boutonVue);
    const rang = AccesRapides.rang("vueDesTableaux"),
      options = $(":scope > .barreDOptions", boutonVue);
    if (!rang || !options) return;
    const type = Tableau.prefs().type,
      liste = this.liste().filter(page => NOMS_DES_TABLEAUX[page.type]);
    const ligne = ligneDesSeances(rang),
      droite = droiteDuTableau(options),
      menu = boutonDuMenu(this, rang, ligne),
      actions = actionsDesSeances(ligne);
    /* ↶ ↷ et la corbeille rouge (tableaux/historique.js) : seuls sur le tableau, en haut à droite, au même endroit sur chaque tableau */
    if (!$(".historiqueDuTableau", droite)) {
      droite.insertAdjacentHTML("beforeend", html`${HistoTab.barreHtml()}`);
      HistoTab.brancher(droite);
    }
    boutonsDesActions(this, actions);
    const gear = $("#boutonChoixDesTableaux", rang) || $("#boutonChoixDesTableaux", boutonVue);
    if (gear && gear.parentElement !== actions) actions.append(gear);
    const aide = $("#boutonAideDuTableau", rang) || $("#boutonAideDuTableau", boutonVue);
    if (aide && aide.parentElement !== actions) actions.append(aide);
    const popover = fenetreDuMenu(this, rang, ligne, menu);
    this.remplirMenu(menu, popover, liste, type);
    if (!this._resize) {
      this._resize = true;
      addEventListener("resize", () => {
        if ($("#tbPgPop")?.matches(":popover-open")) this.placerMenu();
      });
    }
    this.retrouver().catch(erreur => JournalErreurs.rattrapee(erreur, "tableaux : séances à retrouver"));
  },
  /* le contenu du menu : les séances rangées par tableau, celui affiché d'abord, puis dans l'ordre des onglets */
  remplirMenu(menu, popover, liste, type) {
    menu.innerHTML = html`${svg("fichier")}<span>Séances</span><span class="seancesCompte">${liste.length}</span>${svg("bas", "seancesChevron")}`;
    menu.title = "Séances enregistrées des tableaux, rangées par tableau";
    /** Dit quand la séance a été enregistrée. @param {SeanceEnregistree} x */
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
    popover.innerHTML = html`<div class="seancesFenetreTitre">Séances des tableaux</div>${
      liste.length
        ? types.map(typeOnglet =>
            groupeSeances(
              NOMS_DES_TABLEAUX[typeOnglet],
              ICONES_TYPES_TAB[typeOnglet] || "tableau",
              typeOnglet === type ? "affiché" : "",
              liste
                .filter(page => page.type === typeOnglet)
                .map(page =>
                  itemSeance(page, ["ouvrir-page", "modifier-page", "supprimer-page"], "tableau", quand(page))
                )
            )
          )
        : html`<p class="seancesVide">Aucune séance enregistrée. Utilisez l'icône d'enregistrement à droite pour garder le tableau affiché.</p>`
    }`;
    /** @type {NodeListOf<HTMLElement>} */ (popover.querySelectorAll("[data-ouvrir-page]")).forEach(
      bouton =>
        (bouton.onclick = () => {
          this.fermerMenu();
          this.ouvrir(/** @type {string} */ (bouton.dataset.ouvrirPage));
        })
    );
    /** @type {NodeListOf<HTMLElement>} */ (popover.querySelectorAll("[data-modifier-page]")).forEach(
      bouton =>
        (bouton.onclick = () => {
          this.fermerMenu();
          this.modifier(/** @type {string} */ (bouton.dataset.modifierPage));
        })
    );
    /** @type {NodeListOf<HTMLElement>} */ (popover.querySelectorAll("[data-supprimer-page]")).forEach(
      bouton => (bouton.onclick = () => this.supprimer(/** @type {string} */ (bouton.dataset.supprimerPage)))
    );
  },
  fermerMenu() {
    const popover = $("#tbPgPop");
    if (popover?.matches(":popover-open")) popover.hidePopover();
  },
  /** Place le menu sous le bouton des pages. */
  placerMenu() {
    const bouton = $("#tableauPageMenu"),
      popover = $("#tbPgPop");
    if (!bouton || !popover) return;
    const rect = bouton.getBoundingClientRect(),
      larg = Math.min(27 * parseFloat(getComputedStyle(document.documentElement).fontSize), innerWidth - 32);
    popover.style.width = larg + "px";
    popover.style.left = Math.max(16, Math.min(rect.left, innerWidth - larg - 16)) + "px";
    popover.style.top = rect.bottom + 8 + "px";
    popover.style.maxHeight = Math.max(160, Math.min(560, innerHeight - rect.bottom - 24)) + "px";
  },
  /** Supprime une séance enregistrée : elle quitte la liste, puis son fichier s'efface. Coupée entre les deux, elle est
   *  retrouvée au prochain démarrage (retrouver). */
  async supprimer(id) {
    const x = this.liste().find(seance => seance.id === id);
    if (!x) return;
    this.fermerMenu();
    if (!Store.dir)
      return toast(`Connectez le dossier « ${DOSSIER_NOM} » (Réglages) pour supprimer une séance.`, "warn");
    if (!(await Dialogue.confirmer(`Supprimer la séance « ${esc(x.nom)} » ?`, { ok: "Supprimer", danger: true })))
      return;
    this.ecrireListe(this.liste().filter(seance => seance.fichier !== x.fichier));
    this.rendre();
    try {
      await Store.vider();
      await (await Store.sousDossier(["documents", "tableaux"], false)).removeEntry(x.fichier);
    } catch (erreur) {
      // un fichier déjà parti n'est pas une panne ; sinon la séance est toujours là, et le menu la montre
      if (/** @type {Error} */ (erreur).name !== "NotFoundError") {
        this.ecrireListe([...this.liste(), x]);
        this.rendre();
        return toast(`« ${x.nom} » n'a pas pu être supprimée : ${raisonDeLaPanne(erreur)}.`, "warn");
      }
    }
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
      bande: [...document.querySelectorAll("#surfaceDuTableau .bandeNumeriqueCase")]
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
      <div class="pageCouleur"><span class="small">Couleur du ` +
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
          ? `<button class="btn" data-sup style="color:${COULEURS_DES_SEANCES.supprimer}">Supprimer</button>` +
            `<span style="flex:1"></span><button class="btn" data-rem>Remplacer par le tableau affiché</button>`
          : ""
      }
        <button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>${existe ? "Enregistrer" : "Enregistrer la séance"}</button></div>`,
      (
        /** @type {HTMLElement} */ dialogue,
        /** @type {import("../coeur/dialogues.js").FermetureDeDialogue<ChoixDeSeance>} */ fermer
      ) => {
        let teinte = couleur;
        dialogue.addEventListener("keydown", (/** @type {KeyboardEvent} */ evenement) => {
          evenement.stopPropagation();
          if (evenement.key === "Enter") elementExige("[data-ok]", dialogue).click();
        });
        /** @type {NodeListOf<HTMLElement>} */ (dialogue.querySelectorAll("[data-couleur-choix]")).forEach(
          bouton =>
            (bouton.onclick = () => {
              teinte = /** @type {string} */ (bouton.dataset.couleurChoix);
              dialogue
                .querySelectorAll("[data-couleur-choix]")
                .forEach((/** @type {Element} */ element) => element.classList.toggle("on", element === bouton));
            })
        );
        /** Ferme la fenêtre en renvoyant l'action choisie. */
        /** @param {string} action */
        const valeur = action => {
          const n = /** @type {HTMLInputElement} */ ($("#nomSeanceEnregistree", dialogue)).value.trim();
          if (!n && action !== "sup") return toast("Donnez un nom à la séance.", "warn");
          fermer({ nom: n, couleur: teinte, action });
        };
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        elementExige("[data-ok]", dialogue).onclick = () => valeur("ok");
        $("[data-sup]", dialogue)?.addEventListener("click", () => valeur("sup"));
        $("[data-rem]", dialogue)?.addEventListener("click", () => valeur("rem"));
        setTimeout(() => {
          const champ = /** @type {HTMLInputElement} */ ($("#nomSeanceEnregistree", dialogue));
          champ.focus();
          champ.select();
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
      nom: `${NOMS_DES_TABLEAUX[prefs.type]} ${jourEcrit(instant)} ${MOIS[instant.getMonth()]}`,
      couleur: PAGES_COUL[liste.filter(page => page.type === prefs.type).length % PAGES_COUL.length],
    });
    if (!reponse) return;
    const contenu = JSON.stringify(this.donnees());
    /** @type {string} le nom que le fichier a reçu */
    let fichier;
    try {
      const dossier = await Store.sousDossier(["documents", "tableaux"], true),
        demande = new File([contenu], this.fichier(reponse.nom)),
        reserves = this.liste().map(page => page.fichier);
      ({ nom: fichier } = await rangerSansRemplacer(dossier, demande, reserves));
    } catch (e) {
      return toast(`Enregistrement impossible : ${raisonDeLaPanne(e)}.`, "warn");
    }
    // la liste d'avant la fenêtre peut dater : un autre poste y a peut-être ajouté une séance entre-temps
    this.ecrireListe([
      ...this.liste(),
      {
        id: "p" + Date.now().toString(36),
        nom: reponse.nom,
        couleur: reponse.couleur,
        type: prefs.type,
        fichier,
        date: instant.toISOString(),
      },
    ]);
    this.rendre();
    toast(`Séance enregistrée : « ${reponse.nom} » est dans le menu « Séances ».`);
  },
  /** Ouvre une séance enregistrée. */
  async ouvrir(id) {
    const x = this.liste().find(seance => seance.id === id);
    if (!x) return;
    /** @type {string | null} */
    let texte;
    try {
      texte = await Store.lire("documents/tableaux/" + x.fichier, true);
    } catch (erreur) {
      return toast(`Glacis ne peut pas lire la séance « ${x.nom} » (${raisonDeLaPanne(erreur)}).`, "warn");
    }
    if (!texte)
      return toast(
        `Séance introuvable dans Documents › tableaux (${x.fichier}). Elle a peut-être été déplacée ou supprimée.`,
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
    const x = this.liste().find(seance => seance.id === id);
    if (!x) return;
    const reponse = await this.fenetre({ titre: "Séance enregistrée", nom: x.nom, couleur: x.couleur, existe: true });
    if (!reponse) return;
    if (reponse.action === "sup") return this.supprimer(id);
    if (!this.liste().some(seance => seance.id === id))
      return toast(`« ${x.nom} » vient d'être supprimée sur un autre poste : rien n'est changé.`, "warn");
    if (reponse.action === "rem") {
      if (Tableau.prefs().type !== x.type) return toast("Affichez d'abord le bon tableau.", "warn");
      try {
        await Store.ecrire("documents/tableaux/" + x.fichier, JSON.stringify(this.donnees()));
        toast(`« ${x.nom} » remplacée par le tableau affiché.`);
      } catch (e) {
        return toast(`Enregistrement impossible : ${raisonDeLaPanne(e)}.`, "warn");
      }
    }
    const { nom, couleur } = reponse;
    this.ecrireListe(this.liste().map(seance => (seance.id === id ? { ...seance, nom, couleur } : seance)));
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
