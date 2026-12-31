/* Appel : onglet à part (matin / après-midi), motifs, retards, validation, historique mensuel modifiable.
   Le fichier du jour (suivi/AAAA-MM-JJ.json) porte appel = { matin: {absents, valide}, apm: {absents, valide} | null,
     motifs: {nom: {motif, note}}, retards: {matin: [], apm: []} }. « absents » du jour (utilisés par le tirage, les
     groupes, la cantine…) = la demi-journée en cours.
   Couche : fonctions (eleves/). Emploie coeur/ (dont rafraichirEntete, coeur/application.js : la barre de menus),
     calendrier/ et, dans eleves/, la cantine, le tirage et le panneau Élèves.
   Données : écrit les sections « appel » et « absents » du fichier du jour par ecrireJour ; l'historique du mois
     relit et corrige ces fichiers (code demandé s'il est défini).
   Accroches : appelDe est lu par journee/rendu.js et l'assistant ; après chaque absence : rafraichirEntete,
     Tirage.rendreTags, Cantine.rendre, rafraichirEleves, puis l'accroche « appel:ecrit » (annoncée à qui voudra l'écouter) ; un élève absent n'est plus « préparé » au tirage.
     Se redessine à « ordre:change » (ordre-des-prenoms.js).
   Pourquoi ainsi : boucle écrite avec panneau-eleves.js, tirage.js et cantine.js : l'appel prévient les écrans
     voisins, et ceux-ci lisent les absents (elle fait partie de la grande boucle des écrans, dette connue ;
     demiCourante est dans eleves-et-appel.js, pour éviter une boucle entre les deux
     modules). */
import { ajouterJours, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { rafraichirEntete } from "../coeur/application.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { Dialogue } from "../coeur/dialogues.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import {
  apBarre,
  apHtmlPrevoir,
  apLignesAbsents,
  apLignesRetards,
  apSans,
  apTagsNoms,
  apTitreAbsents,
} from "./appel-vues.js";
import { Cantine } from "./cantine.js";
import { disposerLesPrenoms } from "./colonnes-de-prenoms.js";
import {
  appelAvecAbsencePrevue,
  appelBascule,
  demiCourante,
  ecrireJour,
  encoreUnEleve,
  erreurDesDatesPrevues,
  inscritsAuj,
  jour,
  joursDeClasseDeLEleve,
} from "./eleves-et-appel.js";
import { motifsSansSante } from "./motifs-de-l-appel.js";
import { OrdreDesPrenoms } from "./ordre-des-prenoms.js";
import { rafraichirEleves } from "./panneau-eleves.js";
import { clesRemplacees, prenomsRemplaces, PrenomsSuivis } from "./prenoms-suivis.js";
import { Tirage } from "./tirage.js";

/** Les membres qu'Appel a dès ce module (appel-historique.js et appel-correction.js y ajoutent les leurs).
 *  @typedef {{retablir: (etat: EtatDe<AppelComplet>) => void,
 *    declarerPartie: (partie: object) => void, demi: ?NomDeDemi, conteneur?: ?HTMLElement,
 *    rendre: (zone?: HTMLElement) => void, brancher: (zone: HTMLElement, contexte: ContexteDeLEcran) => void,
 *    prevoir: () => Promise<void>}} MembresDuCoeurDAppel */
/** Appel avec son historique et la correction d'un jour : ce qu'un module qui l'emploie y trouve, et ce que « this » désigne dans chaque méthode.
 *  @typedef {MembresDuCoeurDAppel & import("./appel-historique.js").MembresDeLHistorique &
 *    import("./appel-correction.js").MembresDeLaCorrection} AppelComplet */
/** Ce que l'écran du jour passe à ses gestes : la date, la demi-journée affichée et celle d'en ce moment, les élèves
 *  inscrits, les absents et les retardataires de la demi-journée.
 *  @typedef {{date: Date, demi: NomDeDemi, cour: NomDeDemi, ins: string[], abs: string[], ret: string[]}} ContexteDeLEcran */
/** @typedef {import("./eleves-et-appel.js").AppelDuJour} AppelDuJour */
/** @typedef {import("./eleves-et-appel.js").DemiAppel} DemiAppel */
/** @typedef {import("./eleves-et-appel.js").FichierDuJour} FichierDuJour */
/** @typedef {import("./eleves-et-appel.js").AbsencePrevue} AbsencePrevue */
/** @typedef {import("./eleves-et-appel.js").NomDeDemi} NomDeDemi */
/** L'appel d'un jour sous sa forme actuelle (matin, après-midi, motifs, retards), même pour un ancien fichier qui ne portait que « absents ».
 * @param {?FichierDuJour} j le fichier du jour
 * @returns {AppelDuJour} */
function appelDe(j) {
  const appelJour = /** @type {AppelDuJour} */ (j?.appel ? structuredClone(j.appel) : appelDUnAncienFichier(j));
  appelJour.matin ||= { absents: [], valide: null };
  appelJour.motifs = motifsSansSante(appelJour.motifs || {});
  appelJour.retards ||= /** @type {{matin: string[], apm: string[]}} */ ({});
  appelJour.retards.matin ||= [];
  appelJour.retards.apm ||= [];
  return appelJour;
}
/** un ancien fichier du jour ne portait que la liste « absents » : elle vaut pour le matin, et pour l'après-midi
   s'il y a des absents
   @param {?{absents?: string[]}} j @returns {{matin: DemiAppel, apm: ?DemiAppel}} */
function appelDUnAncienFichier(j) {
  const absents = j?.absents || [];
  return {
    matin: { absents: [...absents], valide: null },
    apm: absents.length ? { absents: [...absents], valide: null } : null,
  };
}
/** la demi-journée dont les absents sont « en cours » : celle d'en ce moment aujourd'hui, le matin d'un jour à venir,
   l'après-midi d'un jour passé
   @param {Date} date @returns {NomDeDemi} */
function demiEnCoursLe(date) {
  const jourVise = texteDeLaDate(date),
    aujourdhui = texteDeLaDate(maintenant());
  if (jourVise === aujourdhui) return demiCourante();
  return jourVise > aujourdhui ? "matin" : "apm";
}
/** écrit l'appel d'un jour et recalcule la liste des absents « en cours » @param {Date} date @param {AppelDuJour} appelJour */
function ecrireAppel(date, appelJour) {
  const auj = texteDeLaDate(date) === texteDeLaDate(maintenant()),
    demi = demiEnCoursLe(date);
  ecrireJour(
    { appel: appelJour, absents: [...(demi === "apm" && appelJour.apm ? appelJour.apm : appelJour.matin).absents] },
    date
  );
  if (auj) {
    rafraichirEntete();
    Tirage.rendreTags?.();
    Cantine.rendre?.();
    rafraichirEleves();
    Crochets.annoncer("appel:ecrit");
  }
  if ($("#panneau-historiqueAppel")) Appel.rendreHist();
}
/** Réécrit l'appel d'un jour avec ses motifs traduits (motifs-de-l-appel.js) ; rien d'autre ne change, ni les absents retenus ce
 *  jour-là, dont la cantine se sert. Ce jour vient d'être lu. @param {Date} date @param {AppelDuJour} appelJour */
const traduireLesMotifs = (date, appelJour) =>
  ecrireJour({ appel: { ...appelJour, motifs: motifsSansSante(appelJour.motifs) } }, date);
/** bascule absent / présent pour la demi-journée en cours (utilisé partout) @param {string} nom le prénom @param {NomDeDemi} [demi] */
function basculerAbsent(nom, demi = demiCourante()) {
  if (!encoreUnEleve(nom)) return;
  const date = maintenant(),
    appelJour = appelBascule(appelDe(jour()), demi, nom);
  if (Tirage.prepare === nom) Tirage.retablir({ prepare: null });
  ecrireAppel(date, appelJour);
}
/** Le bouton « Refaire l'appel » : après confirmation, tout le monde redevient présent et l'appel est à valider de nouveau. Les
 *  motifs restent, comme quand on touche un prénom par erreur : un remplaçant ne les voit pas, et une absence prévue a déjà le sien.
 *  @param {ElementDePage} zone @param {NomDeDemi} demi @param {(modification: (appel: AppelDuJour) => unknown) => void} maj_ */
function brancherRefaire(zone, demi, maj_) {
  $("#appelRefaire", zone)?.addEventListener("click", async () => {
    if (
      !(await Dialogue.confirmer(
        `Refaire l'appel ${demi === "matin" ? "du matin" : "de l'après-midi"} ? Tout le monde redevient présent et l'appel sera à valider de nouveau. Les motifs et les notes déjà écrits restent.`,
        { ok: "Refaire l'appel" }
      ))
    )
      return;
    maj_(appelCopie => {
      appelCopie[demi] = { absents: [], valide: null };
      appelCopie.retards[demi] = [];
    });
    toast("Appel remis à zéro : cliquez sur les absents puis validez.");
  });
}
const PREVOIR_UNE_ABSENCE = declarerEcranProtege("Prévoir une absence", { seulementUnGeste: true });

/** L'appel : écran à part, absences, motifs, retards, validation, historique du mois. `Appel.rendre` redessine l'écran. */
const Appel = /** @type {AppelComplet & ThisType<AppelComplet>} */ ({
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {EtatDe<AppelComplet>} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Une partie d'Appel écrite dans un autre module (l'historique du mois) y ajoute ses membres ; elle ne peut pas en
   *  remplacer un (règle « chacun chez soi »). @param {object} partie */
  declarerPartie(partie) {
    for (const cle of Object.keys(partie)) {
      if (Object.hasOwn(this, cle))
        throw new Error(`Appel.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[cle] = /** @type {Record<string, unknown>} */ (partie)[cle];
    }
  },
  demi: null,
  /** Dessine l'onglet Appel : demi-journées, prénoms (absent, en retard), absents et motifs, validation. */
  rendre(zone) {
    this.conteneur = zone = zone || /** @type {HTMLElement} */ (this.conteneur);
    if (!zone?.isConnected) return;
    const date = maintenant(),
      j = jour(),
      appelJour = appelDe(j),
      cour = demiCourante(),
      demi = this.demi || cour;
    const ecole = Calendrier.estEcole(date),
      propose = demi === "apm" && !appelJour.apm,
      x = propose ? { absents: appelJour.matin.absents, valide: null } : /** @type {DemiAppel} */ (appelJour[demi]);
    const ins = OrdreDesPrenoms.ranger("appel", inscritsAuj()),
      abs = ins.filter(eleve => x.absents.includes(eleve)),
      ret = ins.filter(eleve => appelJour.retards[demi].includes(eleve));
    const touche = !propose && (x.valide || x.absents.length || appelJour.retards[demi].length);
    const reserve = ModeRemplacant.actif();
    const horsClasse = ecole
        ? ""
        : html`<p class="small">Pas de classe aujourd'hui d'après le calendrier : l'appel reste possible.</p>`,
      proposition = propose
        ? html`<p class="appelProposition">Proposition : les absents du matin. Vérifiez qui est revenu, puis validez.</p>`
        : "";
    zone.innerHTML = html`<div class="appelOnglet">
      ${apBarre({ demi, cour, x, ins, abs, touche, reserve })}
      ${horsClasse}
      ${proposition}
      <div class="appelColonnes">
        <div class="tags appelNomsEleves" id="appelNoms">${apTagsNoms(ins, abs, ret)}</div>
        <div class="appelAbsents" data-tour="appel.retards">
          ${apTitreAbsents(ins, abs)}
          ${apLignesAbsents(abs, appelJour, reserve)}
          ${apLignesRetards(ret)}
          ${reserve ? html`<p class="small">Les motifs et les jours passés sont réservés à l'enseignant.</p>` : ""}
        </div></div>
</div>`;
    disposerLesPrenoms(elementExige("#appelNoms", zone), "appel");
    this.brancher(zone, { date: date, demi, cour, ins, abs, ret });
    const ajout = zone.querySelector("#appelAjouterEleves");
    if (ajout) ajout.onclick = () => Crochets.annoncer("classe:ouvrir");
  },
  /* gestes de l'onglet : demi-journée, prénoms, motif, retard, validation, refaire l'appel, historique, prévoir une absence */
  brancher(zone, { date: date, demi, cour, ins, abs, ret }) {
    /** Applique une modification à l'appel du jour, l'enregistre et redessine l'onglet. */
    const maj_ = (/** @type {(appel: AppelDuJour) => unknown} */ modification) => {
      const fichierJour = structuredClone(jour()),
        appelCopie = appelDe(fichierJour);
      if (demi === "apm" && !appelCopie.apm) appelCopie.apm = { absents: [...appelCopie.matin.absents], valide: null };
      modification(appelCopie);
      ecrireAppel(date, appelCopie);
      this.rendre();
    };
    zone.querySelectorAll("[data-demi-journee]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.demi =
            bouton.dataset.demiJournee === cour ? null : /** @type {NomDeDemi} */ (bouton.dataset.demiJournee);
          this.rendre();
        })
    );
    zone.querySelectorAll("#appelNoms [data-eleve]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const n = /** @type {string} */ (bouton.dataset.eleve);
          if (ret.includes(n))
            return maj_(appelCopie => (appelCopie.retards[demi] = apSans(appelCopie.retards[demi], n)));
          basculerAbsent(n, demi);
          this.rendre();
        })
    );
    zone.querySelectorAll("[data-motif-eleve]").forEach(
      menu =>
        (menu.onchange = () => {
          const n = /** @type {string} */ (menu.dataset.motifEleve);
          if (!encoreUnEleve(n)) return this.rendre();
          maj_(
            appelCopie =>
              (appelCopie.motifs[n] = { ...appelCopie.motifs[n], motif: /** @type {string} */ (menu.value) })
          );
        })
    );
    zone.querySelectorAll("[data-ret]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const n = /** @type {string} */ (bouton.dataset.ret);
          if (!encoreUnEleve(n)) return this.rendre();
          maj_(appelCopie => {
            /** @type {DemiAppel} */ (appelCopie[demi]).absents = /** @type {DemiAppel} */ (
              appelCopie[demi]
            ).absents.filter(eleve => eleve !== n);
            if (!appelCopie.retards[demi].includes(n)) appelCopie.retards[demi].push(n);
          });
        })
    );
    zone
      .querySelectorAll("[data-ann]")
      .forEach(
        bouton =>
          (bouton.onclick = () =>
            maj_(
              appelCopie =>
                (appelCopie.retards[demi] = apSans(
                  appelCopie.retards[demi],
                  /** @type {string} */ (bouton.dataset.ann)
                ))
            ))
      );
    $("#appelValider", zone)?.addEventListener("click", () => {
      maj_(appelCopie => {
        /** @type {DemiAppel} */ (appelCopie[demi]).valide = maintenant().toISOString();
      });
      toast(`Appel ${demi === "matin" ? "du matin" : "de l'après-midi"} validé : ${ins.length - abs.length} présents.`);
    });
    brancherRefaire(zone, demi, maj_);
    $("#boutonHistoriqueAppel", zone)?.addEventListener("click", () => this.historique());
    $("#appelPrevoir", zone)?.addEventListener("click", () => this.prevoir());
  },
  /* Absence annoncée : mêmes fichiers quotidiens, aucune validation anticipée de l’appel. */
  async prevoir() {
    if (!(await Code.exiger(PREVOIR_UNE_ABSENCE))) return;
    const debut = texteDeLaDate(ajouterJours(maintenant(), 1)),
      noms = OrdreDesPrenoms.eleves("appel");
    if (!noms.length) return toast("Ajoutez d’abord les élèves dans les réglages.");
    /* demander l'élève et les dates, puis noter l'absence prévue dans chaque jour de classe de la période */
    const absence = await DialogueProtege.ouvrir(
      apHtmlPrevoir(noms, debut),
      (
        /** @type {HTMLElement} */ dialogue,
        /** @type {(reponse: ?(AbsencePrevue & {dates: string[]})) => void} */ fermer
      ) => {
        dialogue.classList.add("appelDialoguePrevoir");
        dialogue.dataset.tour = "appel.prevoir";
        elementExige("#appDebut", dialogue).onchange = () => {
          if (
            /** @type {HTMLInputElement} */ ($("#appFin", dialogue)).value <
            /** @type {HTMLInputElement} */ ($("#appDebut", dialogue)).value
          )
            /** @type {HTMLInputElement} */ ($("#appFin", dialogue)).value = /** @type {HTMLInputElement} */ (
              $("#appDebut", dialogue)
            ).value;
        };
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        elementExige("[data-ok]", dialogue).onclick = () => {
          const nom = /** @type {HTMLInputElement} */ ($("#appNom", dialogue)).value,
            debut = /** @type {HTMLInputElement} */ ($("#appDebut", dialogue)).value,
            fin = /** @type {HTMLInputElement} */ ($("#appFin", dialogue)).value;
          const erreurDesDates = erreurDesDatesPrevues(debut, fin, texteDeLaDate(maintenant()));
          if (erreurDesDates) {
            elementExige("#appErreur", dialogue).textContent = erreurDesDates;
            return;
          }
          const dates = joursDeClasseDeLEleve(nom, debut, fin);
          if (!dates.length) {
            elementExige("#appErreur", dialogue).textContent =
              "Aucun jour de classe avec cet élève inscrit dans cette période.";
            return;
          }
          fermer({
            nom,
            dates,
            demi: /** @type {AbsencePrevue["demi"]} */ (
              /** @type {HTMLInputElement} */ ($("#appDemi", dialogue)).value
            ),
            motif: /** @type {HTMLInputElement} */ ($("#appMotif", dialogue)).value,
            note: /** @type {HTMLInputElement} */ ($("#appNote", dialogue)).value.trim(),
          });
        };
      }
    );
    if (!absence || !encoreUnEleve(absence.nom)) return;
    for (const k of absence.dates) {
      const j = (await Store.lireCle("jour:" + k)) || { date: k, absents: [] };
      ecrireAppel(dateDuTexte(k), appelAvecAbsencePrevue(appelDe(j), absence));
    }
    this.mois = dateDuTexte(absence.dates[0]);
    this.rendre();
    toast(`Absence prévue enregistrée : ${absence.dates.length} jour${absence.dates.length > 1 ? "s" : ""}.`);
  },
});

Crochets.sur("ordre:change", fonctionnalite => {
  if (fonctionnalite !== "appel") return;
  Appel.rendre();
  if ($("#panneau-historiqueAppel")) Appel.rendreHist();
});

/** Une demi-journée d'appel, chaque absent passé par « remplacer ». @template {?DemiAppel|undefined} Demi
 *  @param {Demi} demi @param {import("./prenoms-suivis.js").RemplacerPrenom} remplacer */
const demiRemplacee = (demi, remplacer) => demi && { ...demi, absents: prenomsRemplaces(demi.absents, remplacer) };
PrenomsSuivis.declarerDuJour({
  lieu: "Appel",
  section: "appel",
  /** Les absents et les retards de chaque demi-journée, et le motif de chaque absence. */
  remplacer: (appelJour, remplacer) => ({
    ...appelJour,
    matin: demiRemplacee(appelJour.matin, remplacer),
    apm: demiRemplacee(appelJour.apm, remplacer),
    motifs: appelJour.motifs && clesRemplacees(appelJour.motifs, remplacer),
    retards: appelJour.retards && {
      matin: prenomsRemplaces(appelJour.retards.matin, remplacer),
      apm: prenomsRemplaces(appelJour.retards.apm, remplacer),
    },
  }),
  ecrire: (appel, date) => ecrireJour({ appel }, date),
});
PrenomsSuivis.declarerDuJour({
  lieu: "Appel",
  section: "absents",
  remplacer: prenomsRemplaces,
  ecrire: (absents, date) => ecrireJour({ absents }, date),
});

export { appelDe, ecrireAppel, traduireLesMotifs, basculerAbsent, Appel };
