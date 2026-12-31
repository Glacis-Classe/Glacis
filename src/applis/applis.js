/* Explorer : l'écran « Apps » ouvert par « Explorer » dans la navigation de droite, dans toutes les versions.
   Onglets Applis, Outils, Sites web et Documents (et des dossiers de « documents » choisis : chaque onglet s'allume ou
   s'éteint dans les réglages du panneau), recherche dans tous les onglets allumés, grille d'icônes, ouverture et
   fermeture animées ; « Choisir » (onglets Applis et Outils) décoche ce qu'on ne veut pas voir, comme pour les tableaux et
   les rituels ; clic droit sur une icône : épingler au dock ou masquer.
   Couche : fonctions (applis/). Emploie outils/ (BoiteOutils, Outils, OUTILS, OutilsPerso : onglet Outils), documents/
     documents.js (extensions, Visionneuse), tableaux/ (Tableau, Lecture : ouvrir un tableau ou un texte à lire),
     et le socle (norm ; ModeRemplacant : pas de « Choisir » pendant le mode remplaçant, lu au socle). L'objet Applis
     est écrit en plusieurs fichiers (declarerPartie) : ce fichier (le socle : état, rendu de la grille, dock),
     applis-panneau.js (le panneau : réglages des onglets, ouverture, mouvements), applis-contenu.js (le contenu des
     onglets et la recherche), applis-lancement.js (lire, lancer et afficher une appli), applis-barre.js (sa barre de menus), applis-marque-pages.js
     (Essentiels et marque-pages), applis-pont.js (ce que l'appli demande à Glacis), applis-reglages.js (les
     réglages protégés par le code) et applis-ajout.js (ajouter une appli reçue).
   Données : préférences « applis » (onglets allumés, dossiers de documents, applis masquées : Applis.regler, seul point
     d'écriture ici) et « outilsMasques » (écrite par Outils) ; lit les sites enregistrés (préférence « liens ») ; le
     dernier onglet ouvert est retenu sur ce poste (clé du navigateur PREFIXE_DES_CLES + « -applis-onglet »).
   Accroches : déclare la vue « appli » (titre dans la barre de menus, encre des tableaux) ; Panneaux.garderEchap ; deux
     sources du dock (Lanceur.declarerSource « a: » : les applis ouvertes ou épinglées, « e: » : un document par son
     chemin) ; écoute « dock:epingle » (marquer les tuiles épinglées) et « vue:affichee » (quitter la vue appli) ; écoute
     les messages de la page (le pont des applis : applis-pont.js). Appelé par demarrage/, accompagnement/ et
     journee/widgets-classe.js.
   Pourquoi ainsi : (1) la règle de recherche « mot par mot » (motsRecherche, rangRecherche) est rangée ici : Explorer
     ne doit pas employer l'assistant, qui s'en sert aussi (accompagnement/recherche.js) ;
     (2) l'objet est coupé en plusieurs fichiers, chacun sous les 400 lignes ; les parties l'importent, elles se
     chargent donc après lui : aucun emploi de leurs membres au chargement (Applis.init n'écoute que plus tard). */
import { Crochets } from "../coeur/crochets.js";
import { DOSSIER_NOM, EDITION, ModeRemplacant, PREFIXE_DES_CLES } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Lanceur } from "../coeur/lanceur.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Store } from "../coeur/stockage.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { declarerVue, vue } from "../coeur/vues.js";

/* La règle de recherche d'Explorer, « mot par mot », dans n'importe quel ordre (« jeu sons » trouve « Jeu des sons ») :
   chaque mot tapé doit commencer un mot du nom, de la description ou des mots-clés ; à partir de 3 lettres, il peut
   aussi être au milieu d'un mot du nom. L'assistant s'en sert aussi (accompagnement/recherche.js : Recherche.mots,
   Recherche.rang). Rangée ici : Explorer ne doit pas employer l'assistant. */
/** Les mots d'une recherche, normalisés (sans accents ni majuscules). @param {string} saisie @returns {string[]} */
function motsRecherche(saisie) {
  return texteDeRecherche(saisie).split(" ").filter(Boolean);
}
/** Rang d'un élément : 0 = tous les mots dans le nom, 1 = une partie dans le nom, 2 = seulement ailleurs, -1 = absent.
 *  @param {{nom: string, desc?: string, mots?: string}} element @param {string[]} mots @returns {number} */
function rangRecherche(element, mots) {
  const nom = texteDeRecherche(element.nom),
    motsNom = nom.split(" "),
    motsDescription = texteDeRecherche([element.desc, element.mots].filter(Boolean).join(" ")).split(" ");
  let dansNom = 0;
  for (const mot of mots) {
    if (motsNom.some(motDuNom => motDuNom.startsWith(mot)) || (mot.length >= 3 && nom.includes(mot))) dansNom++;
    else if (!motsDescription.some(motDeDescription => motDeDescription.startsWith(mot))) return -1;
  }
  if (dansNom === mots.length) return 0;
  return dansNom ? 1 : 2;
}
/** Un onglet d'Explorer : de base (BASE), ou un dossier de « documents » choisi dans les réglages (son chemin). « fin »
 *  le range après les dossiers ; « actif » dit s'il est allumé.
 *  @typedef {{id: string, type: string, nom: string, icone: string, actif?: boolean, fin?: boolean, chemin?: string[]}} OngletDExplorer */
/** Une tuile d'Explorer (appli, fonction, outil, site, document, sous-dossier, « Nouveau … ») : sa clé (ce qui
 *  s'épingle et se garde en marque-page), ce qu'elle montre et ce qu'elle ouvre ; « vignette » remplace l'icône par une
 *  image quand elle est lue ; « rang » est sa note dans une recherche.
 *  @typedef {{cle?: string, nom: string, desc?: string, mots?: string, icone: MorceauHtml, etiquette?: string,
 *    masque?: boolean, nouveau?: boolean, rang?: number, vignette?: ?((zoneIcone: HTMLElement) => unknown),
 *    ouvrir: (tuile?: ?HTMLElement) => unknown}} ElementDExplorer */
/** Ce que applis.js écrit lui-même : l'état d'Explorer et le rendu de la grille. « _numeroDuRendu » numérote les rendus (le dernier
 *  gagne), « _focusAvant » retient ce qui avait le focus avant l'ouverture.
 *  @typedef {{
 *    declarerPartie(partie: PartieDObjet<Explorer>): void,
 *    CLE_ONGLET: string, BASE: OngletDExplorer[], ouvert: boolean, onglet: ?string, chemin: string[], requete: string,
 *    reglage: ?{choix: ?(string[])}, choix: boolean, items: ElementDExplorer[], urls: string[],
 *    liste: import("./applis-lancement.js").Appli[], scene: ?import("./applis-lancement.js").SceneAppli,
 *    scenes: import("./applis-lancement.js").SceneAppli[], _numeroDuRendu?: number, _focusAvant?: ?HTMLElement,
 *    disponible(): boolean, init(): void, rendre(premier?: boolean): Promise<void>,
 *    barreDeChoixHtml(onglet: OngletDExplorer): MorceauHtml,
 *    rendreOnglets(fond: HTMLElement, onglets: OngletDExplorer[]): void,
 *    lireContenu(listeOnglets: OngletDExplorer[]): Promise<{items: ElementDExplorer[], titre: MorceauHtml,
 *      onglet: ?OngletDExplorer, choisissable: boolean}>,
 *    brancherTuiles(corps: HTMLElement, items: ElementDExplorer[], choisissable: boolean): void,
 *    marquerEpingles(): void, messageVide(): string, fil(onglet: OngletDExplorer): MorceauHtml,
 *    choisirOnglet(id: string): void,
 *  }} CoeurDExplorer */
/** Explorer : l'écran des applis, outils, sites et documents (panneau, onglets, recherche, grille), écrit en plusieurs
 *  fichiers ; `Applis.ouvrir()` l'ouvre, `Applis.lancer(a)` lance une appli.
 *  @typedef {CoeurDExplorer
 *    & import("./applis-ajout.js").MembresDeLAjout
 *    & import("./applis-barre.js").MembresDeLaBarre
 *    & import("./applis-contenu.js").MembresDuContenu
 *    & import("./applis-lancement.js").MembresDuLancement
 *    & import("./applis-marque-pages.js").MembresDesMarquePages
 *    & import("./applis-panneau.js").MembresDuPanneau
 *    & import("./applis-pont.js").MembresDuPont
 *    & import("./applis-reglages.js").MembresDesReglages} Explorer */
const Applis = /** @type {Explorer} */ (
  /** @type {unknown} les membres des parties arrivent par declarerPartie */ (
    /** @satisfies {CoeurDExplorer & ThisType<Explorer>} */ ({
      /** Une partie de l'objet écrite dans un autre module (applis-ajout.js, applis-barre.js, applis-contenu.js, applis-lancement.js,
       *  applis-marque-pages.js, applis-panneau.js, applis-pont.js, applis-reglages.js) : elle ajoute ses membres ici, sans en remplacer un. */
      declarerPartie(partie) {
        for (const k of Object.keys(partie)) {
          if (Object.hasOwn(this, k))
            throw new Error(`Applis.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
          /** @type {Record<string, unknown>} */ (this)[k] = /** @type {Record<string, unknown>} */ (partie)[k];
        }
      },
      CLE_ONGLET: PREFIXE_DES_CLES + "-applis-onglet",
      BASE: [
        { id: "marques", type: "marques", nom: "Marque-pages", icone: "marquePage" },
        { id: "applis", type: "applis", nom: "Applis", icone: "applis" },
        { id: "outils", type: "outils", nom: "Outils", icone: "outils" },
        { id: "sites", type: "sites", nom: "Sites web", icone: "globe" },
        { id: "documents", type: "documents", nom: "Documents", icone: "dossier" },
      ],
      ouvert: false,
      onglet: null,
      chemin: [],
      requete: "",
      reglage: null,
      choix: false,
      items: [],
      urls: [],
      liste: [],
      scene: null, // appli affichée : {a, cadre, url}
      scenes: [], // applis ouvertes (vivantes), dans l'ordre d'ouverture
      disponible() {
        return true;
      },
      /** Branche l'écoute des messages des applis et le retour de la vue « appli ». */
      init() {
        window.addEventListener("message", evenement => this.pontMessage(evenement));
        Crochets.sur(
          "vue:affichee",
          /** @param {string} nouvelle @param {string} avant */ (nouvelle, avant) => {
            if (avant === "appli" && nouvelle !== "appli") document.body.classList.remove("focus");
          }
        );
      },

      /* ---------- rendu ---------- */
      /** @param {boolean} [premier] */
      async rendre(premier) {
        const fond = $("#applis");
        if (!fond) return;
        const corps = /** @type {ElementDePage} */ ($("#explorerContenu", fond)),
          listeOnglets = this.onglets(),
          n = (this._numeroDuRendu = (this._numeroDuRendu || 0) + 1);
        elementExige("#explorerBoutonReglages", fond).classList.toggle("on", !!this.reglage);
        elementExige("#explorerBoutonReglages", fond).setAttribute("aria-pressed", String(!!this.reglage));
        fond.classList.toggle("reglage", !!this.reglage);
        if (this.reglage) return this.rendreReglages(corps);
        this.rendreOnglets(fond, listeOnglets);
        if (!listeOnglets.length) {
          corps.innerHTML = html`<div class="explorerVide">${svg("rouage")}<b>Aucun onglet affiché</b><span>Le rouage, en haut à droite, permet de les choisir.</span></div>`;
          return;
        }
        const { items, titre, onglet: onglet, choisissable } = await this.lireContenu(listeOnglets);
        if (n !== this._numeroDuRendu) return; // une saisie plus récente a déjà redessiné
        this.liberer();
        this.items = items;
        const vide = this.requete ? `Rien ne correspond à « ${this.requete} ».` : this.messageVide();
        const barre =
          !choisissable || this.requete ? html`` : this.barreDeChoixHtml(/** @type {OngletDExplorer} */ (onglet));
        const icone = this.requete ? "loupe" : "applis";
        const contenu = items.length
          ? this.grilleHtml(items, onglet)
          : html`<div class="explorerVide">${svg(icone)}<span>${vide}</span></div>`;
        corps.innerHTML = html`${titre}${contenu}${barre}`;
        this.brancherTuiles(corps, items, choisissable);
        this.brancherMarquePages(corps, onglet);
        this.marquerEpingles();
      },
      /* sous la grille d'applis ou d'outils : « Choisir les … affichés » (et combien sont masqués), ou « Terminé » pendant le choix */
      barreDeChoixHtml(onglet) {
        const applis = onglet?.type === "applis",
          quoi = applis ? "applis" : "outils",
          choisir = applis ? "Choisir les applis affichées" : "Choisir les outils affichés";
        if (this.choix)
          return html`<div class="explorerChoix on"><span>${svg("coche")} Cochez les ${quoi} à afficher : un clic sur une icône la montre ou la masque.</span><button type="button"
        class="btn actionPrincipale" data-choix>Terminé</button></div>`;
        const nMasq = this.masquesDe(onglet.type).length;
        const accord = (applis ? "e" : "") + (nMasq > 1 ? "s" : "");
        const masques = nMasq ? html`<span class="small">${nMasq} masqué${accord}</span>` : html``;
        const aide = `Décocher les ${quoi} à ne pas montrer (${applis ? "elles" : "ils"} restent disponibles : il suffit de les recocher)`;
        return html`<div class="explorerChoix"><button type="button"
      class="btn mini" data-choix title="${aide}">${svg("rouage")}<span>${choisir}</span></button>${masques}</div>`;
      },
      /* les onglets (contrôle segmenté : la pastille glisse, coeur/animations.js) */
      rendreOnglets(fond, onglets) {
        // un bouton par onglet ; l'infobulle d'un dossier donne son chemin dans « documents »
        const bouton = /** @param {OngletDExplorer} onglet */ onglet => {
          const choisi = onglet.id === this.onglet && !this.requete;
          const infoBulle =
            onglet.type === "dossier"
              ? "documents › " + /** @type {string[]} */ (onglet.chemin).join(" › ")
              : onglet.nom;
          return html`<button type="button" class="boutonPictogramme explorerOngletBouton${choisi ? " on" : ""}" role="tab" aria-selected="${choisi}" aria-label="${onglet.nom}"
        data-onglet-applis="${onglet.id}" title="${infoBulle}">${svg(onglet.icone)}<span>${onglet.nom}</span></button>`;
        };
        elementExige("#appliOnglets", fond).innerHTML = html`${onglets.map(bouton)}`;
        elementExige("#appliOnglets", fond)
          .querySelectorAll("[data-onglet-applis]")
          .forEach(
            /** @param {HTMLElement} bouton */ bouton =>
              (bouton.onclick = () => this.choisirOnglet(/** @type {string} */ (bouton.dataset.ongletApplis)))
          );
      },
      /* le contenu de l'onglet choisi, ou les résultats de la recherche dans tous les onglets */
      async lireContenu(listeOnglets) {
        let /** @type {ElementDExplorer[]} */ items,
          titre = html``;
        const onglet = this.requete ? null : listeOnglets.find(entree => entree.id === this.onglet) || listeOnglets[0];
        /* « Choisir » (onglets Applis et Outils) : tout est montré, une pastille dit ce qui est affiché */
        const choisissable =
          !!onglet && ["applis", "outils"].includes(onglet.type) && EDITION !== "remplacant" && !ModeRemplacant.actif();
        if (!choisissable) this.choix = false;
        try {
          if (this.requete) items = await this.chercher(this.requete, listeOnglets);
          else {
            this.onglet = /** @type {OngletDExplorer} */ (onglet).id;
            items = await this.elements(/** @type {OngletDExplorer} */ (onglet), this.choix);
            titre = this.fil(/** @type {OngletDExplorer} */ (onglet));
          }
        } catch (e) {
          console.warn("applis", e);
          JournalErreurs.rattrapee(e, "applis : liste d'Explorer");
          items = [];
        }
        return { items, titre, onglet: onglet, choisissable };
      },
      /* ce qu'on fait sur la grille : ouvrir ou masquer une tuile, « Choisir », fil d'Ariane, clic droit */
      brancherTuiles(corps, items, choisissable) {
        corps.querySelectorAll(".appliTuile").forEach(
          /** @param {HTMLElement} tuile */ tuile =>
            (tuile.onclick = () => {
              const element = this.items[+(tuile.dataset.tuileNumero ?? NaN)];
              if (!element) return;
              if (this.choix && element.cle) {
                this.masquer(element.cle, !element.masque);
                return this.rendre();
              }
              if (!this.choix || element.nouveau) element.ouvrir(tuile);
            })
        );
        corps.querySelectorAll("[data-choix]").forEach(
          /** @param {HTMLElement} bouton */ bouton =>
            (bouton.onclick = () => {
              this.choix = !this.choix;
              this.rendre();
            })
        );
        corps.querySelectorAll("[data-fil]").forEach(
          /** @param {HTMLElement} bouton */ bouton =>
            (bouton.onclick = () => {
              this.chemin = this.chemin.slice(0, +(bouton.dataset.fil ?? 0));
              this.rendre().then(() => this.animerTuiles(0, -1));
            })
        );
        items.forEach((element, i) =>
          element.vignette?.(
            /** @type {HTMLElement} */ (
              corps.querySelector(`.appliTuile[data-tuile-numero="${i}"] .explorerEnveloppeIcone`)
            )
          )
        );
        /* clic droit (ou touche Menu) sur ce qui s'épingle : le petit menu du dock (coeur/lanceur.js) */
        corps.oncontextmenu = /** @param {MouseEvent} evenement */ evenement => {
          const tuile = evenement.target?.closest?.(".appliTuile"),
            element = tuile && this.items[+(tuile.dataset.tuileNumero ?? NaN)];
          if (element && Lanceur.epinglable(element.cle) && !this.choix) {
            evenement.preventDefault();
            Lanceur.menu(tuile, /** @type {string} */ (element.cle), {
              marquePage: /** @type {{actif: boolean, basculer: () => unknown} | undefined} */ (
                this.optionMarquePage(element)
              ),
              masquer:
                choisissable && this.masquable(element.cle)
                  ? () => {
                      this.masquer(element.cle, true);
                      this.rendre();
                    }
                  : undefined,
            });
          }
        };
      },
      /* une petite épingle sur les tuiles gardées dans le dock */
      marquerEpingles() {
        $("#explorerContenu")
          ?.querySelectorAll(".appliTuile")
          .forEach(
            /** @param {HTMLElement} tuile */ tuile => {
              const element = this.items[+(tuile.dataset.tuileNumero ?? NaN)],
                epingle =
                  !!element && Lanceur.epinglable(element.cle) && Lanceur.epingle(/** @type {string} */ (element.cle)),
                marque = tuile.querySelector(".explorerEpingle");
              if (epingle && !marque)
                tuile.append(el("span", { class: "explorerEpingle", title: "Gardé dans le dock" }, svg("epingle")));
              else if (!epingle && marque) marque.remove();
            }
          );
      },
      /** Le message affiché quand l'onglet n'a rien à montrer. */
      messageVide() {
        const onglet = /** @type {OngletDExplorer} */ (this.onglets().find(onglet => onglet.id === this.onglet));
        if (!Store.dir && !["outils", "sites", "applis", "marques"].includes(onglet?.type))
          return "Le dossier « " + DOSSIER_NOM + " » n'est pas connecté.";
        return (
          /** @type {Record<string, string>} */ ({
            marques: "Aucun marque-page : le ruban d'une icône la garde ici.",
            applis: "Aucune appli affichée : « Choisir les applis affichées » permet de les retrouver.",
            outils: "Aucun outil affiché.",
            sites: "Aucun site enregistré : le bouton « Nouveau site » en crée un.",
            documents: "Ce dossier est vide.",
            dossier: "Ce dossier est vide.",
          })[onglet?.type] || ""
        );
      },
      /** Le fil d'Ariane des documents (dossiers ouverts), ou rien si on est à la racine. */
      fil(onglet) {
        if (!["documents", "dossier"].includes(onglet.type) || !this.chemin.length) return html``;
        const racine = onglet.type === "dossier" ? onglet.nom : "Documents";
        const etape = /** @param {string} nomDossier @param {number} i */ (nomDossier, i) =>
          html`<span>›</span><button type="button" data-fil="${i + 1}">${nomDossier}</button>`;
        return html`<div class="explorerCheminDossiers"><button type="button" data-fil="0">${svg("dossier")}${racine}</button>${this.chemin.map(etape)}</div>`;
      },
      /** Change d'onglet : efface la recherche, retient l'onglet et redessine avec un glissement dans le sens du
       *  changement. */
      choisirOnglet(id) {
        if (this.requete) {
          this.requete = "";
          elementExige("#appliRecherche").value = "";
        }
        const onglet = this.onglets(),
          i = onglet.findIndex(onglet => onglet.id === id),
          j = onglet.findIndex(onglet => onglet.id === this.onglet);
        this.onglet = id;
        this.chemin = [];
        this.retenirOnglet(id);
        this.rendre().then(() => this.animerTuiles(0, Math.sign(i - j)));
      },
    })
  )
);
Applis.init();

declarerVue("appli", {
  titre: () => Applis.scene?.appli.nom, // son nom dans la barre de menus (coeur/acces-rapides.js)
  encre: () => Applis.scene && "appli|" + (Applis.scene.appli?.id || Applis.scene.appli?.nom || ""), // tableaux/surcouche.js
});

Panneaux.garderEchap(() => Applis.ouvert);

/* les applis et les documents dans le dock (coeur/lanceur.js) : clés « a:… » et « e:… » */
Lanceur.declarerSource("a:", {
  /** Un appli pour le dock : sa tuile, son image et sa façon de s'ouvrir. */
  /** @param {string} id @param {string} cle */
  element(id, cle) {
    const appli = Applis.liste.find(entree => entree.id === id);
    if (!appli) return null;
    return {
      cle,
      act: "appli:" + id,
      vue: true,
      nom: appli.nom,
      tuile: Applis.iconeAppli(appli, "navLettres"),
      image: () => Lanceur.image(/** @type {import("../coeur/lanceur.js").AppliDuDock} */ (appli)),
      ouvrir: () => Applis.lancer(appli),
    };
  },
  ouvertes: () => Applis.scenes.map(scene => "a:" + scene.appli.id),
  affiche: /** @param {string} id */ id => vue === "appli" && Applis.scene?.appli.id === id,
  // le dock n'attend qu'un oui ou non : la scène elle-même vaut « oui »
  vivante: /** @param {string} id */ id => /** @type {boolean} */ (/** @type {unknown} */ (Applis.ouverte(id))),
  /** @param {string} id */
  quitter(id) {
    Applis.quitterScene(true, id);
    if ($("#applis.ouvert")) Applis.rendre();
  },
  relire: () => Applis.lireApplis(),
});
/* un document : retrouvé par son chemin à l'ouverture (déplacé ou supprimé : un message le dit) */
Lanceur.declarerSource("e:", {
  /** Un document pour le dock : sa tuile, son nom, son chemin et sa façon de s'ouvrir. */
  /** @param {string} id @param {string} cle */
  element(id, cle) {
    const n = id.split("/").pop();
    if (!n) return null;
    const { sorte, marque } = Applis.sorteDoc(n);
    return {
      cle,
      act: "doc:" + id,
      nom: Applis.nomDoc(n),
      desc: "documents › " + id.split("/").join(" › "),
      tuile: html`<span class="navigationDocument explorerDocument ${sorte}">${marque}</span>`,
      ouvrir: () => Applis.ouvrirDocChemin(id),
    };
  },
});
/* une tuile épinglée ou retirée depuis le petit menu du dock : Explorer ouvert met à jour ses épingles */
Crochets.sur("dock:epingle", () => {
  if ($("#applis.ouvert")) Applis.marquerEpingles();
});

export { motsRecherche, rangRecherche, Applis };
