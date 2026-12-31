/* Rappels, l'alerte : la cloche de la barre et son info-bulle, le bandeau qui sonne, « C'est noté », le report, les cases
   des notes et les raccourcis de l'enseignant.
   Couche : fonctions (entete/). Partie de Rappels (rappels.js), ajoutée par Rappels.declarerPartie ; emploie le socle,
     calendrier/calendrier.js, Sonnerie (rappels.js).
   Données : lit et écrit la liste des rappels par Rappels.liste et Rappels.sauver.
   Accroches : aucune ; demarrage/demarrage.js appelle Rappels.maj à chaque tour de la cadence.
   Pourquoi ainsi : Rappels tient en plusieurs fichiers pour rester lisible ; ses membres s'appellent par « Rappels.nom »
     ou « this », jamais par une importation de ce module (il se charge après rappels.js). */
import { ajouterJours, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { dateTexte, maintenant, texteDeLaDate } from "../coeur/temps.js";
import { Rappels, RP_JOURS, Sonnerie } from "./rappels.js";

/** @typedef {import("./rappels.js").Rappel} Rappel */
/** @typedef {import("./rappels.js").Entree} Entree */

/** @typedef {import("./rappels.js").BrouillonDeRappel} BrouillonDeRappel */
/** Les membres que cette partie ajoute à Rappels : la cloche, l'alerte qui sonne, les cases et les phrases qui disent
 *  quand revient un rappel.
 *  @typedef {{maj: (force?: boolean) => void, titreDeLaPastille: (sonnent: Entree[], notes: Entree[], avenir: Entree[]) => string,
 *    temoin: (classe: string) => void, alerte: (sonnent: Entree[], force?: boolean) => void,
 *    alarmeDuBandeauHtml: (x: Rappel, instant: Date, minutes: number) => string, marquerVu: (id: string | undefined) => void,
 *    reporter: (id: string | undefined) => void, cocher: (id: string | undefined, coche: boolean) => void,
 *    recents: <Marque>(marques?: Record<string, Marque>) => Record<string, Marque>, resume: (x: BrouillonDeRappel) => string,
 *    quandRevient: (x: BrouillonDeRappel) => string, raccourcis: () => [string, string][]}} MembresDeLAlerte */

Rappels.declarerPartie(
  /** @satisfies {MembresDeLAlerte & ThisType<import("./rappels.js").MembresDesRappels>} */ ({
    /* appelé chaque seconde par la boucle principale */
    maj(force) {
      const pastille = $("#chipRappel");
      if (!pastille) return;
      const entrees = this.aujourdhui(),
        sonnent = entrees.filter((/** @type {Entree} */ entree) => entree.e === "sonne"),
        notes = entrees.filter((/** @type {Entree} */ entree) => entree.e === "actif"),
        avenir = entrees.filter((/** @type {Entree} */ entree) => entree.e === "avenir" || entree.e === "attente");
      let classe = "";
      if (sonnent.length) classe = "sonne";
      else if (notes.length) classe = "note";
      if (pastille.dataset.classePastille !== classe || force) {
        pastille.className = classe;
        pastille.dataset.classePastille = classe;
      }
      const nombre = sonnent.length || notes.length;
      const contenu = html`${svg("cloche")}${nombre > 1 ? html`<i class="nombreDeRappels">${nombre}</i>` : ""}`;
      if (pastille.innerHTML !== String(contenu)) pastille.innerHTML = html`${contenu}`;
      pastille.title = this.titreDeLaPastille(sonnent, notes, avenir);
      this.temoin(classe);
      this.alerte(sonnent, force);
    },
    /* l'info-bulle de la cloche : les alarmes qui sonnent, sinon les notes du jour, sinon la prochaine alarme */
    titreDeLaPastille(sonnent, notes, avenir) {
      if (sonnent.length)
        return "Rappel : " + sonnent.map((/** @type {Entree} */ entree) => entree.x.texte).join(" · ");
      if (notes.length)
        return "À ne pas oublier : " + notes.map((/** @type {Entree} */ entree) => this.libelle(entree.x)).join(" · ");
      if (avenir.length) return `Prochaine alarme : ${this.heure(avenir[0].x.heure)} · ${avenir[0].x.texte}`;
      return "Rappels : alarmes et notes à ne pas oublier";
    },
    /* la cloche est toujours visible dans la barre de menus (l'ancien témoin des languettes rangées, #entRp, a disparu le
     11 novembre 2026) ; le corps de page garde ses classes rappelNoteJaune / rappelAlarmeRouge (jaune : une note · rouge : une alarme) */
    temoin(classe) {
      document.body.classList.toggle("rappelNoteJaune", classe === "note");
      document.body.classList.toggle("rappelAlarmeRouge", classe === "sonne");
    },
    /* bandeau d'alerte ; le son tourne en continu (Sonnerie) tant que ce n'est pas « noté » */
    alerte(sonnent, force) {
      // une clé par liste d'alarmes : le bandeau n'est redessiné que si la liste change
      const cle = sonnent.map((/** @type {Entree} */ entree) => entree.x.id).join(",");
      if (cle !== this.cleAlerte || force) {
        this.cleAlerte = cle;
        let bandeau = $("#rappelAlerte");
        if (!sonnent.length) {
          bandeau?.remove();
        } else {
          if (!bandeau) {
            bandeau = el("div", { id: "rappelAlerte", role: "alert" });
            document.body.append(bandeau);
          }
          const instant = maintenant(),
            minutes = instant.getHours() * 60 + instant.getMinutes();
          bandeau.innerHTML = html`${sonnent.map((/** @type {Entree} */ { x }) => this.alarmeDuBandeauHtml(x, instant, minutes))}`;
          bandeau
            .querySelectorAll("[data-rappel-vu]")
            .forEach(bouton => (bouton.onclick = () => this.marquerVu(bouton.dataset.rappelVu)));
          bandeau
            .querySelectorAll("[data-rep]")
            .forEach(bouton => (bouton.onclick = () => this.reporter(bouton.dataset.rep)));
          bandeau.querySelectorAll("[data-muet]").forEach(
            bouton =>
              (bouton.onclick = () => {
                const jourIso = texteDeLaDate(maintenant());
                this.sauver((/** @type {Rappel[]} */ liste) => {
                  const x = liste.find((/** @type {Rappel} */ rappel) => rappel.id === bouton.dataset.muet);
                  if (x) x.muet = { [jourIso]: true };
                });
              })
          );
        }
      }
      Sonnerie.maj(sonnent);
    },
    /* une alarme du bandeau : texte, heure (dans combien de minutes), couper le son, « + 5 min », « C'est noté » */
    alarmeDuBandeauHtml(x, instant, minutes) {
      const reste = this.heureEnMinutes(x.heure) - minutes;
      let quand = "";
      if (reste > 0) quand = ` · dans ${reste} min`;
      else if (reste === 0) quand = " · maintenant";
      const couper =
        x.son && !x.muet?.[texteDeLaDate(instant)]
          ? html`<button class="btn" data-muet="${x.id}" title="Couper le son, l'alarme reste affichée">${svg("muet")}</button>`
          : "";
      const plusTard = html`<button class="btn" data-rep="${x.id}" title="Me le rappeler dans 5 minutes">+ 5 min</button>`,
        cestNote = html`<button class="btn actionPrincipale" data-rappel-vu="${x.id}">C'est noté</button>`;
      return html`<div class="bandeauAlarme"><span class="clocheAlarme">${svg("cloche")}</span><div class="texteAlarme"><b>${x.texte}</b><span>${this.heure(x.heure)}${quand}</span></div>
            ${couper}${plusTard}${cestNote}</div>`;
    },
    /** Marque une alarme comme « vue » aujourd'hui. */
    marquerVu(id) {
      const jourIso = texteDeLaDate(maintenant());
      this.sauver((/** @type {Rappel[]} */ liste) => {
        const x = liste.find((/** @type {Rappel} */ rappel) => rappel.id === id);
        if (x) x.vu = { ...this.recents(x.vu), [jourIso]: true };
      });
    },
    /** Reporte une alarme de 5 minutes. */
    reporter(id) {
      const instant = maintenant(),
        jourIso = texteDeLaDate(instant);
      this.sauver((/** @type {Rappel[]} */ liste) => {
        const x = liste.find((/** @type {Rappel} */ rappel) => rappel.id === id);
        if (x) x.report = { [jourIso]: instant.getTime() + 5 * 60000 };
      });
    },
    /** Coche ou décoche une note du jour (ou la termine, si elle est à date). */
    cocher(id, coche) {
      const jourIso = texteDeLaDate(maintenant());
      this.sauver((/** @type {Rappel[]} */ liste) => {
        const x = liste.find((/** @type {Rappel} */ rappel) => rappel.id === id);
        if (!x) return;
        if (x.quand === "date") {
          x.fini = coche;
          if (coche) x.finiLe = jourIso;
          else delete x.finiLe;
        } else {
          x.fait = this.recents(x.fait);
          if (coche) x.fait[jourIso] = true;
          else delete x.fait[jourIso];
        }
      });
    },
    /* on ne garde que les 14 derniers jours dans « vu » et « fait » */
    recents(marques = {}) {
      const lim = texteDeLaDate(ajouterJours(maintenant(), -14));
      return Object.fromEntries(Object.entries(marques).filter(([cle]) => cle >= lim));
    },
    /** Le texte court qui dit quand revient un rappel (« chaque lundi », « le 3 décembre »…). */
    resume(x) {
      const quand = this.quandRevient(x);
      if (x.type !== "alarme") return quand;
      const avance = x.avance ? ` (${x.avance} min avant)` : "",
        son = x.son ? " · " + Sonnerie.nom(x.sonId || "carillon") : "";
      return `${quand}, ${this.heure(x.heure)}${avance}${son}`;
    },
    /* quand revient un rappel : chaque semaine, chaque jour de classe, une date, ou une note gardée jusqu'à ce qu'elle soit faite */
    quandRevient(x) {
      if (x.quand === "semaine")
        return (
          "chaque " +
          (x.jours || [])
            .map((/** @type {number} */ j) => RP_JOURS.find(repereJour => repereJour[0] === j)?.[1])
            .filter(Boolean)
            .join(", ")
        );
      if (x.quand === "classe") return "chaque jour de classe";
      if (x.type !== "note" || x.garder === false)
        return "le " + dateTexte(dateDuTexte(/** @type {string} */ (x.date)));
      if (x.date && x.date > texteDeLaDate(maintenant()))
        return "à partir du " + dateTexte(dateDuTexte(x.date)) + ", jusqu'à ce que ce soit fait";
      return "jusqu'à ce que ce soit fait";
    },
    /* Aujourd'hui, demain, prochain jour de classe, lundi prochain */
    raccourcis() {
      const instant = maintenant(),
        propositions = /** @type {[string, string][]} */ ([
          ["Aujourd'hui", texteDeLaDate(instant)],
          ["Demain", texteDeLaDate(ajouterJours(instant, 1))],
        ]);
      let x = ajouterJours(instant, 1);
      for (let k = 0; k < 60 && !Calendrier.estEcole(x); k++) x = ajouterJours(x, 1);
      if (texteDeLaDate(x) !== propositions[1][1]) propositions.push(["Prochain jour de classe", texteDeLaDate(x)]);
      const lun = ajouterJours(instant, (8 - instant.getDay()) % 7 || 7);
      propositions.push(["Lundi prochain", texteDeLaDate(lun)]);
      return propositions.filter(
        (proposition, i, toutes) => toutes.findIndex(autreProposition => autreProposition[1] === proposition[1]) === i
      );
    },
  })
);
