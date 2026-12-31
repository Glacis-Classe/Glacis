/* Calendrier, la fenêtre : le mois, ses cases, « aujourd'hui » et « à venir », le mode modification, l'éditeur d'un jour
   (partie de VueCal).
   Couche : fonctions (calendrier/). Emploie calendrier.js (VueCal et Calendrier, auquel ce fichier ajoute des membres) et
     le socle (panneaux, code de protection, en-tête).
   Données : écrit la donnée « cal » seulement par Calendrier (Calendrier.modifier, Calendrier.data) ; lit CALENDRIERS.
   Accroches : les fenêtres « calendrier » et « jour » du gestionnaire de panneaux ; le code de protection ouvre le mode
     modification.
   Pourquoi ainsi : VueCal tient en deux fichiers pour rester lisible ; ses membres s'appellent par « VueCal.nom » ou
     « this », jamais par une importation de ce module (il se charge après calendrier.js). */
import { CROIX_DU_JOUR_COCHE, MOIS_PIC } from "./calendrier-dessins.js";
import { ajouterJours, Calendrier, dateDuTexte, JOURS_COURTS, memeJour, VueCal } from "./calendrier.js";
import { rafraichirEntete } from "../coeur/application.js";
import { Code } from "../coeur/code-protection.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { dateTexte, JOURS, maintenant, majuscule, MOIS, MOIS_COURTS, texteDeLaDate } from "../coeur/temps.js";

/** @typedef {import("./calendrier.js").Etiquette} Etiquette */
/** @typedef {import("./calendrier.js").EtiquetteDeCase} EtiquetteDeCase */
/** @typedef {import("./calendrier.js").GenreDEtiquette} GenreDEtiquette */
/** @typedef {import("./calendrier.js").MembresDeVueCal} MembresDeVueCal */
/* ---------- Éditeur d'un jour ---------- */
const EditeurJour = {
  /** @type {?Date} */
  date: null,
  /** @type {?HTMLElement} */
  corps: null,
  typeChoisi: "piscine",
  /** Ouvre l'éditeur du jour donné : étiquettes, note et jour avec ou sans école. @param {Date} date */
  ouvrir(date) {
    this.date = date;
    Panneaux.fermer("jour");
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    Panneaux.ouvrir(
      "jour",
      {
        titre: majuscule(dateTexte(date)),
        icone: "calendrier",
        largeur: 34,
        h: 46,
        x: innerWidth - (6.2 + 36) * rem,
        y: 5.8 * rem,
      },
      corps => {
        this.corps = corps;
        this.rendre();
      }
    );
  },
  /** Dessine l'éditeur du jour : étiquettes posées, types à choisir, note. */
  rendre() {
    const corps = /** @type {HTMLElement} */ (this.corps),
      date = /** @type {Date} */ (this.date),
      defaut = Calendrier.defaut(date),
      j = Calendrier.jour(date),
      ecole = Calendrier.estEcole(date);
    const types = Calendrier.data().types;
    // les morceaux de la fenêtre : école ou pas, calendrier officiel, étiquettes du jour, genres d'étiquettes
    const ecoleOuPas = html`<button class="btn${ecole ? " on" : ""}" data-choix-ecole="1">École</button>\
<button class="btn${!ecole ? " on" : ""}" data-choix-ecole="0">Pas d'école</button>`;
    let officiel = "jour de classe";
    if (!defaut.ecole) officiel = "pas de classe" + (defaut.libelle ? ` (${defaut.libelle})` : "");
    const ligneEtiquette = (/** @type {Etiquette} */ etiquette, /** @type {number} */ i) =>
      html`<div class="calendrierEtiquetteLigne">${Calendrier.tagHtml(etiquette)}<button data-retirer="${i}" title="Retirer">${svg("fermer")}</button></div>`;
    const boutonGenre = (/** @type {GenreDEtiquette} */ genre) => {
      const pastille = html`<span class="calendrierPastille" style="background:${genre.couleur}">${svg(genre.icone)}</span>`;
      return html`<button class="boutonTypeEvenement${genre.id === this.typeChoisi ? " on" : ""}" data-genre-evenement="${genre.id}">${pastille}${genre.nom}</button>`;
    };
    const indication = `Texte (facultatif) : ${Calendrier.type(this.typeChoisi).nom}`;
    const etiquettes = (j.tags || []).map(ligneEtiquette),
      ajouter = html`<input type="text" id="editionJourTexte" aria-label="Texte de l'étiquette" placeholder="${indication}">\
<button class="btn actionPrincipale" id="editionJourAjouter">Ajouter</button>`;
    corps.innerHTML = html`<div class="calendrierEdition">
      <section><h3>Ce jour-là</h3>
        <div class="groupeTroisBoutons">${ecoleOuPas}
        ${typeof j.ecole === "boolean" ? html`<button class="btn" data-choix-ecole="r">Revenir au calendrier officiel</button>` : ""}</div>
        <p class="small">Calendrier officiel : ${officiel}.</p>
      </section>
      <section><h3>Étiquettes</h3>
        <div class="liste">${etiquettes.length ? etiquettes : html`<span class="small">Aucune étiquette.</span>`}</div>
        <div class="types">${types.map(boutonGenre)}</div>
        <div class="ligne">${ajouter}</div>
      </section>
      <section><h3>Note personnelle</h3>
        <textarea id="editionJourNote" placeholder="Visible seulement ici, en mode modification.">${j.note || ""}</textarea>
      </section></div>`;
    this.brancher(corps, date);
  },
  /** Branche les boutons et les champs de l'éditeur du jour. */
  brancher(/** @type {HTMLElement} */ corps, /** @type {Date} */ date) {
    corps.querySelectorAll("[data-choix-ecole]").forEach(
      (/** @type {HTMLElement} */ bouton) =>
        (bouton.onclick = () => {
          const numero = bouton.dataset.choixEcole;
          Calendrier.modifier(date, donneesJour => {
            if (numero === "r") delete donneesJour.ecole;
            else donneesJour.ecole = numero === "1";
          });
          this.apres();
        })
    );
    corps.querySelectorAll("[data-retirer]").forEach(
      (/** @type {HTMLElement} */ bouton) =>
        (bouton.onclick = () => {
          Calendrier.modifier(date, donneesJour =>
            /** @type {Etiquette[]} */ (donneesJour.tags).splice(Number(bouton.dataset.retirer), 1)
          );
          this.apres();
        })
    );
    corps.querySelectorAll("[data-genre-evenement]").forEach(
      (/** @type {HTMLElement} */ bouton) =>
        (bouton.onclick = () => {
          this.typeChoisi = bouton.dataset.genreEvenement ?? "";
          this.rendre();
          element("#editionJourTexte", corps).focus();
        })
    );
    /** Ajoute l'étiquette tapée au jour édité. */
    const ajouter = () => {
      const texte = element("#editionJourTexte", corps).value.trim();
      Calendrier.modifier(date, donneesJour => {
        donneesJour.tags = [...(donneesJour.tags || []), { type: this.typeChoisi, ...(texte ? { texte } : {}) }];
      });
      this.apres();
    };
    element("#editionJourAjouter", corps).onclick = ajouter;
    element("#editionJourTexte", corps).addEventListener("keydown", evenement => {
      if (evenement.key === "Enter") ajouter();
    });
    element("#editionJourNote", corps).addEventListener("change", evenement => {
      Calendrier.modifier(
        date,
        donneesJour => (donneesJour.note = /** @type {HTMLInputElement} */ (evenement.target).value.trim())
      );
      VueCal.rendre();
    });
  },
  /** Après un changement : l'éditeur et le calendrier se redessinent, et l'en-tête se met à jour. */
  apres() {
    this.rendre();
    VueCal.rendre();
    rafraichirEntete();
  },
};

/* le bouton qui ramène le calendrier au mois d'aujourd'hui (capsule de la fenêtre) */
const BOUTON_AUJOURD_HUI = html`<button type="button" class="btn actionPrincipale" id="calendrierAujourdhui" title="Revenir au mois d'aujourd'hui">Aujourd'hui</button>`;
/** « Encore 5 jours d'école avant les vacances de Noël » (colonne de côté du calendrier).
 * @param {{ n: number, vac: { nom: string } }} avantVac */
function encoreAvantLesVacancesHtml(avantVac) {
  const vacances = avantVac.vac.nom.replace(/^Vacances /, "vacances ");
  return html`<div style="margin-top:.8rem">Encore <b style="font-size:1.6rem;color:var(--accent)">${avantVac.n}</b> jour${avantVac.n > 1 ? "s" : ""} d'école avant les ${vacances}</div>`;
}
/* un événement à venir (colonne de côté) : le jour, la date, ses étiquettes */
/** @param {{ date: Date, tags: Etiquette[] }} evenement */
function evenementHtml(evenement) {
  const date = evenement.date;
  const quand = html`${JOURS[date.getDay()]}<b>${date.getDate() === 1 ? "1er" : date.getDate()} ${MOIS_COURTS[date.getMonth()]}</b>`;
  return html`<div class="calendrierEvenement" data-date-jour="${texteDeLaDate(date)}"><div class="calendrierEvenementQuand">${quand}</div>
        <div class="calendrierEtiquettes">${evenement.tags.map(etiquette => Calendrier.tagHtml(etiquette))}</div></div>`;
}
/** Le rang d'un jour du mois en lettres : « 1er », « 2e »… @param {number} n */
const ordinal = n => (n === 1 ? "1er" : n + "e");

/** Un élément de la page déjà construite (il existe : l'écran vient d'être dessiné).
 *  @param {string} selecteur @param {ParentNode} [racine] @returns {HTMLInputElement} */
const element = (selecteur, racine = document) => /** @type {HTMLInputElement} */ ($(selecteur, racine));
/** Le calendrier reste ouvert, mais ne se modifie plus ; une étiquette tapée et pas encore ajoutée est rendue après le
 *  code. */
const MODIFIER_LE_CALENDRIER = declarerEcranProtege("Modifier le calendrier", {
  fenetres: ["jour"],
  saisies: "#editionJourTexte",
  refermer: () => VueCal.quitterLaModification(),
});
VueCal.declarerPartie(
  /** @type {Partial<MembresDeVueCal> & ThisType<MembresDeVueCal>} */ ({
    /* Glacis se verrouille : le calendrier ouvert se redessine tel que la classe le voit */
    quitterLaModification() {
      if (!this.edition) return;
      this.edition = false;
      this.rendre();
    },
    /* une fenêtre d'outil (déplaçable, agrandissable) au lieu d'un plein écran */
    ouvrir() {
      if (!this.mois) {
        const date = maintenant();
        this.mois = new Date(date.getFullYear(), date.getMonth(), 1);
      }
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      Panneaux.basculer(
        "calendrier",
        {
          titre: "Calendrier",
          icone: "calendrier",
          largeur: Math.min(104, innerWidth / rem - 12),
          h: Math.min(60, innerHeight / rem - 9),
          agrandir: true,
        },
        (corps, fenetre) => {
          corps.innerHTML = html`<div id="calendrierVue" class="calendrierPanneau"></div>`;
          this.monterEnTete(fenetre);
          this.rendre();
          fenetre.addEventListener("fermeture", () => {
            this.fenetre = null;
            if (this.edition) {
              this.edition = false;
              Panneaux.fermer("jour");
            }
          });
        }
      );
    },
    /* l'en-tête dans le gabarit : modifier et imprimer (commandes de la fenêtre), « ? » ; le mois se change dans la capsule */
    monterEnTete(fenetre) {
      this.fenetre = fenetre;
      const bouton = (/** @type {string} */ id, /** @type {string} */ nom, /** @type {string} */ icone) =>
        html`<button type="button" class="boutonPictogramme" id="${id}" title="${nom}" aria-label="${nom}">${svg(icone)}</button>`;
      Panneaux.gabarit(fenetre, { aide: () => this.bulles() });
      Panneaux.commandes(
        fenetre,
        html`${bouton("calEdit", "Modifier le calendrier", "crayonEdit")}${bouton("calPrint", "Imprimer ce mois (A4 paysage)", "imprimer")}`
      );
      Panneaux.capsule(
        fenetre,
        html`${bouton("calPrec", "Mois précédent", "precedent")}${BOUTON_AUJOURD_HUI}${bouton("calSuiv", "Mois suivant", "suivant")}
       <span class="filet"></span>${bouton("calCocher", "Cocher tous les jours passés de ce mois", "coche")}`
      );
    },
    /** Les bulles d'aide de l'écran du calendrier : l'élément visé et ce que l'on peut y faire. */
    bulles() {
      return [
        { sur: "#calPrec", texte: "Mois précédent, mois suivant, ou retour à aujourd'hui." },
        { sur: "#calCocher", texte: "Cocher tous les jours passés de ce mois." },
        {
          sur: "#calEdit",
          texte: "Modifier : changer « école / pas d'école » d'un jour, ajouter une étiquette ou une note.",
        },
        { sur: "#calPrint", texte: "Imprimer ce mois (A4 paysage)." },
        { sur: ".calendrierGrille", texte: "Un clic sur un jour le coche (en modification : l'éditeur du jour)." },
      ];
    },
    decaler(n) {
      this.mois = new Date(this.mois.getFullYear(), this.mois.getMonth() + n, 1);
      this.rendre();
    },
    /* dans sa fenêtre seulement ; le bouton 🖨 imprime le mois affiché */
    rendre() {
      const fenetreVue = $("#calendrierVue");
      if (!fenetreVue) return;
      this.dessiner();
    },
    /** Imprime le mois affiché, en A4 paysage. */
    imprimer() {
      const contenu = $("#calendrierVue .calendrierPrincipal");
      if (!contenu) return;
      const feuille = el("div", { id: "calendrierImpression" });
      feuille.append(contenu.cloneNode(true));
      document.body.append(feuille);
      document.body.classList.add("impressionCalendrier");
      /** Fin de l'impression : la copie du mois est retirée de la page. */
      const fin = () => {
        feuille.remove();
        document.body.classList.remove("impressionCalendrier");
        removeEventListener("afterprint", fin);
      };
      addEventListener("afterprint", fin);
      window.print();
      setTimeout(fin, 1500);
    },
    /** Dessine tout l'écran : le mois, la colonne de droite et les boutons. */
    dessiner() {
      const fenetreVue = $("#calendrierVue");
      if (!fenetreVue || (fenetreVue.classList.contains("hidden") && !this.impression)) return;
      const auj = maintenant(),
        y = this.mois.getFullYear(),
        mois = this.mois.getMonth();
      const premier = new Date(y, mois, 1),
        decal = (premier.getDay() + 6) % 7,
        nbj = new Date(y, mois + 1, 0).getDate();
      const semaines = Math.ceil((decal + nbj) / 7);
      const cases = JOURS_COURTS.map((/** @type {string} */ j) => html`<div class="calendrierJourSemaine">${j}</div>`);
      for (let i = 0; i < semaines * 7; i++) {
        const n = i - decal + 1;
        cases.push(
          n < 1 || n > nbj
            ? html`<div class="calendrierJour vide"></div>`
            : this.celluleJour(new Date(y, mois, n), i, n, semaines, auj)
        );
      }
      fenetreVue.innerHTML = html`<div class="card calendrierPrincipal">
        <div class="calendrierEnTete">
          <div class="calendrierImage"><svg viewBox="0 0 48 48">${html.brut(MOIS_PIC[mois])}</svg></div>
          <div class="calendrierTitreDuMois">${MOIS[mois]}</div><div class="calendrierAnnee">${y}</div>
        </div>
        ${this.edition ? html`<div class="calendrierBandeau">Mode modification : cliquez sur un jour pour changer « école / pas d'école », ajouter une étiquette ou une note.</div>` : ""}
        <div class="calendrierGrille${this.edition ? " calendrierEnEdition" : ""}" data-tour="calendrier.grille" style="grid-template-rows:3.1rem repeat(${semaines},minmax(0,1fr))">${cases}</div>
      </div>
      <div class="calendrierCote">${this.cote(auj)}</div>`;
      this.brancherJours(fenetreVue, auj);
    },
    /* la case d'un jour du mois (i : rang dans la grille, n : numéro du jour, semaines : nombre de lignes de la grille) */
    celluleJour(date, i, n, semaines, auj) {
      const defaut = Calendrier.defaut(date),
        j = Calendrier.jour(date),
        ecole = Calendrier.estEcole(date);
      const cls = ["calendrierJour"];
      if (!ecole) cls.push("off");
      if (ecole && !defaut.ecole) cls.push("ecoleplus");
      if (memeJour(date, auj)) cls.push("today");
      const lab = this.libelleDuJourHtml(date, i, n, { defaut, j, ecole });
      /* étiquettes du jour, puis les périodes particulières de l'emploi du temps qui s'y appliquent (preparer/edt-periodes.js) */
      const tags = [
        ...(j.tags || []),
        ...(ecole ? Calendrier.edt.periodesDu(date).map(periode => ({ per: periode })) : []),
      ];
      const complet = tags.length === 1 || (tags.length === 2 && semaines <= 5 && !lab);
      const vis = complet ? this.etiquettesEntieresHtml(tags) : this.etiquettesEnIconesHtml(tags);
      return html`<div class="${cls.join(" ")}" data-date-jour="${texteDeLaDate(date)}">${lab}${vis}${this.edition && j.note ? html`<span class="note"></span>` : ""}
        ${j.coche ? html.brut(CROIX_DU_JOUR_COCHE) : ""}
        <span class="numeroDeLaCase">${n}</span></div>`;
    },
    /* le libellé d'une case : vacances ou férié (en début de ligne ou de période), jour de classe ajouté, classe retirée */
    libelleDuJourHtml(date, i, n, { defaut, j, ecole }) {
      if (ecole && !defaut.ecole) return html`<div class="libelleDuJour">Jour de classe ajouté</div>`;
      if (!ecole && defaut.ecole && typeof j.ecole === "boolean")
        return html`<div class="libelleDuJour">Pas de classe</div>`;
      if (ecole || !defaut.libelle) return "";
      // un libellé de vacances ne se répète pas : seulement au début d'une ligne ou d'une période
      const veille = ajouterJours(date, -1);
      const debutLigne =
        i % 7 === 0 || n === 1 || Calendrier.defaut(veille).libelle !== defaut.libelle || Calendrier.estEcole(veille);
      if (!defaut.ferie && !debutLigne) return "";
      return html`<div class="libelleDuJour${defaut.ferie ? " ferie" : ""}">${defaut.libelle}</div>`;
    },
    /* les étiquettes d'une case, en entier (quand il y a la place) */
    etiquettesEntieresHtml(tags) {
      const { tag: tagDePeriodeHtml } = Calendrier.edt; // écrit par preparer/edt-periodes.js, qui échappe ses textes
      return html`${tags.map(etiquette => (etiquette.per ? html.brut(tagDePeriodeHtml(etiquette.per)) : Calendrier.tagHtml(/** @type {Etiquette} */ (etiquette))))}`;
    },
    /* les étiquettes d'une case en petites icônes (cinq au plus, puis « +n ») ; rien s'il n'y en a pas */
    etiquettesEnIconesHtml(tags) {
      if (!tags.length) return "";
      // une période particulière a l'icône du calendrier ; une étiquette, celle et la couleur de son genre
      const icone = (/** @type {EtiquetteDeCase} */ etiquette) => {
        if (etiquette.per)
          return html`<span class="calendrierEtiquetteIcone etiquettePeriode" title="Période particulière « ${etiquette.per.nom} »">${svg("calendrier")}</span>`;
        const genre = Calendrier.type(etiquette.type);
        return html`<span class="calendrierEtiquetteIcone" style="background:${genre.couleur}" title="${etiquette.texte || genre.nom}">${svg(genre.icone)}</span>`;
      };
      const plus = tags.length > 5 ? html`<span class="calendrierPlusEtiquettes">+${tags.length - 5}</span>` : "";
      return html`<div class="etiquettesCalendrier">${tags.slice(0, 5).map(icone)}${plus}</div>`;
    },
    /* les clics du mois affiché : boutons du haut, jours (cocher ou modifier) et événements à venir */
    brancherJours(fenetreVue, auj) {
      const fenetre = this.fenetre;
      // les boutons du haut n'existent que si la fenêtre du calendrier est ouverte
      if (fenetre) {
        element("#calPrec", fenetre).onclick = () => this.decaler(-1);
        element("#calSuiv", fenetre).onclick = () => this.decaler(1);
        element("#calendrierAujourdhui", fenetre).onclick = () => {
          this.mois = new Date(auj.getFullYear(), auj.getMonth(), 1);
          this.rendre();
        };
        // entrer en modification demande le code ; en sortir non
        element("#calEdit", fenetre).onclick = async () => {
          if (!this.edition && !(await Code.exiger(MODIFIER_LE_CALENDRIER))) return;
          this.edition = !this.edition;
          if (!this.edition) Panneaux.fermer("jour");
          this.rendre();
        };
        element("#calPrint", fenetre).onclick = () => this.imprimer();
        element("#calCocher", fenetre).onclick = () => this.cocherJusquaHier();
        const e = /** @type {HTMLElement} */ ($("#calEdit", fenetre));
        e.classList.toggle("on", this.edition);
        e.setAttribute("aria-pressed", String(this.edition));
        e.title = e.ariaLabel = this.edition ? "Terminer la modification" : "Modifier le calendrier";
      }
      // un clic sur un jour : l'éditeur du jour en modification, sinon on coche ou décoche le jour
      fenetreVue.querySelectorAll(".calendrierJour[data-date-jour]").forEach((/** @type {HTMLElement} */ cellule) =>
        cellule.addEventListener("click", () => {
          const date = dateDuTexte(/** @type {string} */ (cellule.dataset.dateJour));
          if (this.edition) EditeurJour.ouvrir(date);
          else {
            Calendrier.modifier(date, j => (j.coche = !j.coche));
            this.rendre();
          }
        })
      );
      // un événement à venir : le mois affiché saute à sa date
      fenetreVue.querySelectorAll(".calendrierEvenement[data-date-jour]").forEach(
        (/** @type {HTMLElement} */ ligneEvenement) =>
          (ligneEvenement.onclick = () => {
            const date = dateDuTexte(/** @type {string} */ (ligneEvenement.dataset.dateJour));
            this.mois = new Date(date.getFullYear(), date.getMonth(), 1);
            this.rendre();
          })
      );
    },
    /** Coche tous les jours de classe du mois affiché jusqu'à la veille d'aujourd'hui. */
    cocherJusquaHier() {
      const auj = maintenant(),
        y = this.mois.getFullYear(),
        mois = this.mois.getMonth();
      const copie = structuredClone(Calendrier.data());
      for (
        let date = new Date(y, mois, 1);
        date.getMonth() === mois && date < new Date(auj.getFullYear(), auj.getMonth(), auj.getDate());
        date = ajouterJours(date, 1)
      ) {
        const k = texteDeLaDate(date);
        copie.jours[k] = { ...(copie.jours[k] || {}), coche: true };
      }
      Calendrier.remplacerLesJours(copie);
      this.rendre();
    },
    /** La colonne de droite : le jour d'école d'aujourd'hui, les prochaines vacances et le retour en classe. */
    cote(auj) {
      const ecole = Calendrier.estEcole(auj),
        rang = Calendrier.rang(auj),
        avantVac = Calendrier.avantVacances(auj),
        defaut = Calendrier.defaut(auj);
      let haut;
      if (ecole)
        haut = html`<h3>Aujourd'hui</h3><b class="gros">${ordinal(rang)}</b> jour d'école${rang === 100 ? html` : <b>c'est le 100e jour !</b>` : ""}`;
      else {
        const prochain = Calendrier.prochainJourDeClasse(auj);
        haut = html`<h3>Aujourd'hui</h3><b class="gros" style="font-size:2rem">${defaut.libelle || "Pas d'école"}</b>
      ${prochain ? html`<div class="retourEnClasse">Retour en classe : ${dateTexte(prochain)}</div>` : ""}`;
      }
      const vac = avantVac && avantVac.n > 0 ? encoreAvantLesVacancesHtml(avantVac) : "";
      const evs = Calendrier.prochainsEvenements(auj);
      const liste = evs.length
        ? evs.map(evenementHtml)
        : html`<div class="small">Aucun événement prévu. Utilisez « Modifier » pour en ajouter.</div>`;
      return html`<div class="card carteAujourdhui">${haut}${vac}</div><div class="card avenir"><h3>À venir</h3>${liste}</div>`;
    },
  })
);
