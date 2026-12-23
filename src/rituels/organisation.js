/* Six entrées, avec les anciennes données et les moteurs conservés.
   Couche : fonctions (rituels/).
   Données : lit et écrit les préférences des rituels (ritPrefs, ritRegler, Prefs.lire) : rituels visibles ou masqués, vue du nombre du jour, format du calcul.
   Accroches : aucune.
   Pourquoi ainsi : la liste des six entrées est celle du registre (rituels-registre.js), qui emploie vueNombre ; avant, ce module l'ajustait à son chargement (retrait de la date, de la fluence et de la fleur).
     Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */
import { VueCal } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { dateTexte, maintenant } from "../coeur/temps.js";
import { NIVEAUX } from "../eleves/eleves-et-appel.js";
import { RitMemo } from "./garder-imprimer.js";
import { Rituels } from "./onglet-rituels.js";
import { RitProgression } from "./progression.js";
import { DATE_CARTES, RitDate } from "./rituel-date.js";
import { ritCouleurQuestion, ritNiveau, ritPalier } from "./rituels-multi-niveaux.js";
import { ritMasquer, ritPrefs, ritRegler } from "./rituels.js";

/** @typedef {import("./garder-imprimer.js").SerieGardee} SerieGardee */
/** Ce que la fenêtre « Autour de la date » demande en se fermant : vrai pour le calendrier, faux pour fermer, sinon les
 *  questions à choisir ou le plan à imprimer. @typedef {boolean|?{questions?: string, plan?: string}} DemandeDeLaDate */
/** La fermeture de la fenêtre « Autour de la date ». @typedef {import("../coeur/dialogues.js").FermetureDeDialogue<DemandeDeLaDate>} FermetureDeLaDate */
/** Les membres de l'organisation : ce que l'onglet en emploie (migrer, flashVisible, vueNombre) et le reste.
 *  @typedef {import("./onglet-rituels.js").OrganisationInscrite & {formatCalcul: () => string, nombre: (id: string) => import("./garder-imprimer.js").DonneesDeTirage,
 *    cleNombre: (id: string) => string, changerVue: (vue: string) => void,
 *    format: (id: string, items: string[][], valeur: string, changer: (valeur: string) => void) => void}} MembresDeOrganisation */

/** L'organisation des six rituels : migration des anciens réglages, rituels visibles, vue et clé du nombre du jour, format du calcul.
 *  @type {MembresDeOrganisation & ThisType<MembresDeOrganisation>} */
const RitOrganisation = {
  /** Reprend les anciens réglages (rituels masqués, onglet) pour le regroupement actuel des rituels. */
  migrer() {
    const prefs = ritPrefs(),
      ancien = prefs.onglet;
    if (!prefs.regroupementV1) {
      const masques = Prefs.lire().rituelsMasques || [],
        nouveaux = masques.filter((/** @type {string} */ masque) => !["date", "fluence", "fleur"].includes(masque));
      if (masques.includes("calcul") && !masques.includes("fluence")) nouveaux.splice(nouveaux.indexOf("calcul"), 1);
      if (masques.includes("nombre") && !masques.includes("fleur")) nouveaux.splice(nouveaux.indexOf("nombre"), 1);
      ritMasquer(nouveaux, [...masques]);
      ritRegler(x => {
        x.regroupementV1 = true;
        if (masques.includes("flash")) x.flashNiveaux = Object.fromEntries(NIVEAUX.map(niveau => [niveau, false]));
      });
    }
    if (ancien === "fluence") {
      RitProgression.modifier(reglages => (reglages.calcFormat = "fluence"));
      ritRegler(x => (x.onglet = "calcul"));
    }
    if (ancien === "fleur") {
      RitProgression.modifier(reglages => (reglages.explorerVue = "fleur"));
      ritRegler(x => (x.onglet = "nombre"));
    }
    if (ancien === "date") ritRegler(x => (x.onglet = "calcul"));
  },
  /** Dit si le Flash Maths est affiché pour le niveau des rituels. */
  flashVisible() {
    return ritPrefs().flashNiveaux?.[ritNiveau()] ?? ["GS", "CP"].includes(ritNiveau());
  },
  /** L'activité du calcul mental : « calcul » (réfléchi) ou « fluence ». */
  formatCalcul() {
    return RitProgression.config().calcFormat === "fluence" ? "fluence" : "calcul";
  },
  /** La vue d'« Explorer un nombre » : « cartes » ou « fleur ». */
  vueNombre() {
    return RitProgression.config().explorerVue === "fleur" ? "fleur" : "cartes";
  },
  /** Le nombre gardé ou tiré pour « nombre » ou « fleur ». @param {string} id */
  nombre(id) {
    return RitMemo.serieCourante(id);
  },
  /** La clé qui dit quel nombre est gardé : change avec la source, le niveau et le palier. */
  /** @param {string} id « nombre » ou « fleur » */
  cleNombre(id) {
    const prefs = ritPrefs();
    return id === "nombre"
      ? [prefs.sourceDuNombre || "auto", prefs.nombreChoisi, RitProgression.scope("nombre")].join("|")
      : [ritNiveau(), ritPalier(), prefs.sourceDeLaFleur || "auto", prefs.nombreChoisiPourLaFleur || ""].join("|");
  },
  /** Passe de la vue « Nombre » à la vue « Fleur » (ou l'inverse) en gardant le même nombre. @param {string} vue */
  changerVue(vue) {
    const avant = this.vueNombre(),
      origine = avant === "fleur" ? "fleur" : "nombre",
      cible = vue === "fleur" ? "fleur" : "nombre",
      x = this.nombre(origine);
    ritRegler(prefs => {
      if (origine === "nombre") {
        prefs.sourceDeLaFleur = prefs.sourceDuNombre || "auto";
        prefs.nombreChoisiPourLaFleur = prefs.nombreChoisi || "";
      } else {
        prefs.sourceDuNombre = prefs.sourceDeLaFleur || "auto";
        prefs.nombreChoisi = prefs.nombreChoisiPourLaFleur || "";
      }
    });
    if (x && Number.isFinite(x.n) && !RitMemo.verrou(cible))
      RitMemo.poser(cible, this.cleNombre(cible), {
        n: x.n,
        decimales: x.decimales ?? Math.min(3, (String(x.n).split(".")[1] || "").length),
      });
    RitProgression.modifier(reglages => (reglages.explorerVue = vue));
    Rituels.rendre();
    if (
      x &&
      RitMemo.verrou(cible)?.data.n !== undefined &&
      /** @type {SerieGardee} */ (RitMemo.verrou(cible)).data.n !== x.n
    )
      toast("Cette vue conserve son ancien nombre gardé. Libérez-le pour adopter l’autre nombre.");
  },
  /** Pose un choix (activité ou vue) dans les options du rituel.
   *  @param {string} id @param {string[][]} items les [valeur, libellé] proposés @param {string} valeur la valeur choisie
   *  @param {(valeur: string) => void} changer */
  format(id, items, valeur, changer) {
    const zone = $("#optionsDuRituel");
    if (!zone) return;
    zone.insertAdjacentHTML(
      "afterbegin",
      html`<label>${id === "rcFormat" ? "Activité" : "Vue"} <select id="${id}">${items.map(([option, item]) => html`<option value="${option}"${option === valeur ? html` selected` : ""}>${item}</option>`)}</select></label>`
    );
    elementExige("#" + id).onchange = evenement => changer(/** @type {HTMLSelectElement} */ (evenement.target).value);
  },
};
/* La date du bandeau ouvre une activité autonome, sans modifier RitCartes.etatSerie
   ni les réponses/chronomètres du rituel derrière la boîte de dialogue. */
const ActivitesDate = {
  /** Ouvre la fenêtre « Autour de la date » : cartes d'activités, niveau, correction, calendrier. */
  ouvrir() {
    if (document.querySelector(".fondDeDialogue")) return;
    let niveau = ritNiveau();
    const vus = new Set(),
      date = maintenant();
    const bouton = /** @type {HTMLElement} */ ($("#date"));
    bouton.setAttribute("aria-expanded", "true");
    Dialogue.ouvrir(
      html`<div class="rituelDateActivites"><h3>Autour de la date</h3><div class="rituelDateReglages"><label>Niveau <select id="rituelDateNiveau">${NIVEAUX.map(niveauPropose => html`<option${niveauPropose === niveau ? html` selected` : ""}>${niveauPropose}</option>`)}</select></label><span class="small">Choisir une question à travailler à l'oral ou sur ardoise.</span></div><p class="rituelDateTexte">${dateTexte(date)}</p><div id="rituelDateCartes"></div><div class="boutonsDialogue"><button class="btn" id="rituelDateQuestions" title="Choisir les questions de ce niveau">${svg("liste", "iconeSvg iconeDansTexte")}<span>Questions…</span></button><button class="btn" id="rituelDatePlan" title="Imprimer le plan à plastifier : un encadré numéroté de couleur par question">${svg("grille", "iconeSvg iconeDansTexte")}<span>Plan</span></button><button class="btn" id="rituelDateCorrige" title="Afficher le corrigé du plan : les mêmes encadrés, avec seulement ce que les élèves devaient écrire">${svg("coche", "iconeSvg iconeDansTexte")}<span>Corrigé</span></button><span style="flex:1"></span><button class="btn" id="rituelDateCalendrier">Ouvrir le calendrier</button><button class="btn actionPrincipale" data-ok>Fermer</button></div></div>`,
      (/** @type {HTMLElement} */ boite, /** @type {FermetureDeLaDate} */ fermer) => {
        boite.setAttribute("role", "dialog");
        boite.setAttribute("aria-modal", "true");
        boite.setAttribute("aria-label", "Activités autour de la date");
        boite.tabIndex = -1;
        boite.focus();
        /* socle commun des rituels en cartes (RitSerie) : questions choisies, couleur et numéro de chacune (comme le plan) */
        const cartes = () =>
          /** @type {Array<{k: string, numero: number, valeur: [string, string]}>} */ (
            RitDate.questions(niveau)
              .map((question, i) => ({ k: question, numero: i + 1, valeur: DATE_CARTES[question](date) }))
              .filter(question => question.valeur)
          );
        /** Dessine les cartes d'activités, celles déjà vues étant grisées. */
        const afficher = () => {
          elementExige("#rituelDateCartes", boite).classList.remove("corrige");
          elementExige("#rituelDateCartes", boite).innerHTML = html`${cartes().map(({ k: carte, numero, valeur }) => {
            const reponseHtml = vus.has(carte) ? valeur[1] : "?";
            return html`<button class="rituelDateCarte${vus.has(carte) ? " carteVue" : ""}" data-date="${carte}" aria-pressed="${vus.has(carte)}" style="--lg:${ritCouleurQuestion(numero)}"><i class="rituelDateNumero" aria-hidden="true">${numero}</i><span>${valeur[0]}</span><b>${html.brut(reponseHtml)}</b></button>`;
          })}`;
          /** @type {NodeListOf<HTMLElement>} */ (boite.querySelectorAll("[data-date]")).forEach(
            boutonCarte =>
              (boutonCarte.onclick = () => {
                const k = boutonCarte.dataset.date;
                vus.has(k) ? vus.delete(k) : vus.add(k);
                afficher();
              })
          );
        };
        elementExige("#rituelDateNiveau", boite).onchange = evenement => {
          niveau = /** @type {HTMLSelectElement} */ (evenement.target).value;
          vus.clear();
          afficher();
        };
        elementExige("[data-ok]", boite).onclick = () => fermer(false);
        elementExige("#rituelDateCalendrier", boite).onclick = () => fermer(true);
        elementExige("#rituelDateQuestions", boite).onclick = () => fermer({ questions: niveau });
        elementExige("#rituelDatePlan", boite).onclick = () => fermer({ plan: niveau });
        elementExige("#rituelDateCorrige", boite).onclick = () => {
          const zoneCartes = /** @type {HTMLElement} */ ($("#rituelDateCartes", boite));
          if (zoneCartes.classList.toggle("corrige"))
            RitDate.corrige(zoneCartes, niveau, () => {
              zoneCartes.classList.remove("corrige");
              afficher();
            });
          else afficher();
        };
        boite.addEventListener("keydown", evenement => {
          if (
            !["PageDown", "PageUp"].includes(evenement.key) ||
            /** @type {HTMLElement} */ (evenement.target).closest("select,input,textarea")
          )
            return;
          evenement.preventDefault();
          evenement.stopPropagation();
          const liste = cartes();
          if (evenement.key === "PageDown") {
            const x = liste.find(entree => !vus.has(entree.k));
            if (x) vus.add(x.k);
          } else {
            const x = liste.filter(entree => vus.has(entree.k)).at(-1);
            if (x) vus.delete(x.k);
          }
          afficher();
        });
        afficher();
      }
    ).then(cal => this.suite(cal, bouton));
  },
  /** Ce que demande la fenêtre en se fermant : choisir ou imprimer les questions (puis la rouvrir), ouvrir le calendrier.
   *  @param {DemandeDeLaDate} cal la demande
   *  @param {HTMLElement} bouton le bouton de la date, qui garde le focus */
  async suite(cal, bouton) {
    bouton.setAttribute("aria-expanded", "false");
    if (/** @type {{questions?: string}} */ (cal)?.questions) {
      await RitDate.choisir(/** @type {{questions: string}} */ (cal).questions);
      return this.ouvrir();
    }
    if (/** @type {{plan?: string}} */ (cal)?.plan) {
      await RitDate.plan(/** @type {{plan: string}} */ (cal).plan);
      return this.ouvrir();
    }
    if (cal) VueCal.ouvrir();
    else bouton.focus();
  },
};
{
  const boutonDate = /** @type {HTMLElement} */ ($("#date"));
  boutonDate.setAttribute("role", "button");
  boutonDate.tabIndex = 0;
  boutonDate.setAttribute("aria-haspopup", "dialog");
  boutonDate.setAttribute("aria-expanded", "false");
  boutonDate.addEventListener("click", () => ActivitesDate.ouvrir());
  boutonDate.addEventListener("keydown", evenement => {
    if (["Enter", " "].includes(evenement.key)) {
      evenement.preventDefault();
      evenement.stopPropagation();
      ActivitesDate.ouvrir();
    }
  });
}

export { RitOrganisation };
