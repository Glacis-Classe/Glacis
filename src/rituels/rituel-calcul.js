/* Calcul mental explicité (rituel) : un objectif, une procédure modèle dite à voix haute, puis une série de cartes de calcul.
   Couche : fonctions (rituels/).
   Données : lit la progression (RitProgression : objectifs de la période) et les réglages des rituels ; écrit la série gardée
     (RitMemo) et l'objectif choisi (RitProgression.modifier).
   Accroches : aucune.
   Pourquoi ainsi : sorti de rituels-multi-niveaux.js, un fichier par rituel ; les procédures sont des textes
     d'enseignant rangés à part (procedures-calcul.js), affichées par le panneau « Comment je fais ? » (procedure-panneau.js).
     Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */

import { $, esc } from "../coeur/page.js";
import { nombreALaFrancaise, ritColonnes, ritPalier } from "./rituels-multi-niveaux.js";
import { Rituels } from "./onglet-rituels.js";
import { ritImprimerCartes, RitMemo } from "./garder-imprimer.js";
import { RitSerie } from "./serie-de-cartes.js";
import { RIT_CALCULS } from "./progression-banque.js";
import { ritCarteCalcul, RitProgression, ritSerieCalculs } from "./progression.js";
import { RitCartes } from "./cartes-des-rituels.js";
import { RitFluence } from "./rituel-fluence.js";
import { RitOrganisation } from "./organisation.js";
import { ProcedurePanneau } from "./procedure-panneau.js";

/* ---------- CALCUL MENTAL : 6 à 12 calculs (avec aide, deux de moins, au moins 4), minuteur, lignes de couleurs, plan à
   plastifier (socle commun RitSerie, plus haut) ; les mêmes couleurs dans le widget « Calcul mental » de l'Accueil ---------- */
/** Le rituel de calcul mental explicité : objectif, procédure (« Comment je fais ? »), série de cartes. */
const RitCalcul = {
  VALEURS: [6, 7, 8, 9, 10, 11, 12],
  reglages() {
    const reglages = RitSerie.reglages("calcul");
    return { n: this.VALEURS.includes(reglages.n) ? reglages.n : 6, minuteur: reglages.minuteur };
  },
  nombre(aide) {
    const n = this.reglages().n;
    return aide ? Math.max(4, n - 2) : n;
  },
  /* la clé de la série en mémoire (RitMemo) : objectif, palier, candidats et nombre de calculs (aussi pour les séances) */
  cle() {
    const progression = RitProgression;
    return [
      progression.scope("calcul"),
      ritPalier(),
      progression.candidats("calcul").join(","),
      this.nombre(progression.contexte().aide),
    ].join("|");
  },
  colonnes(n) {
    return ritColonnes(n);
  },
  /* la série est tirée sous la limite des nombres choisie (progression) */
  preparer(...suite) {
    return RitProgression.sousLimite(() => this.preparerSerie(...suite));
  },
  /** Prépare la série d'opérations de la procédure choisie (gardée en mémoire tant que la clé ne change pas). */
  preparerSerie() {
    const progression = RitProgression,
      contexte = progression.contexte(),
      ids = progression.candidats("calcul");
    if (!ids.length) return null;
    const nombreCalculs = this.nombre(contexte.aide),
      defaut = RIT_CALCULS[progression.objectif("calcul")],
      cle = this.cle();
    /* série toujours complète, même quand « Nombres jusqu'à » est trop petit pour l'objectif : ritSerieCalculs (progression.js) */
    return RitMemo.prendre("calcul", cle, () => ({
      nom: defaut.nom,
      ...ritSerieCalculs(ids, contexte, nombreCalculs),
    }));
  },
  /* calcul réfléchi, ou fluence selon le format choisi (organisation) */
  rendre() {
    RitOrganisation.formatCalcul() === "fluence" ? RitFluence.rendre() : this.rendreCalcul();
    RitOrganisation.format(
      "rcFormat",
      [
        ["calcul", "Calcul réfléchi"],
        ["fluence", "Fluence"],
      ],
      RitOrganisation.formatCalcul(),
      format => {
        RitProgression.modifier(reglages => (reglages.calcFormat = format));
        Rituels.rendre();
      }
    );
  },
  /** Dessine le rituel de calcul mental : procédure, modèle et série d'opérations. */
  rendreCalcul() {
    const progression = RitProgression,
      config = progression.config(),
      contexte = progression.contexte(),
      ids = progression.candidats("calcul");
    $("#ritOpts").innerHTML = progression.selectObjectif("calcul");
    progression.brancherObjectif("calcul");
    if (!ids.length) {
      progression.vide("calcul");
      return;
    }
    const id = progression.objectif("calcul"),
      defaut = RIT_CALCULS[id];
    RitSerie.options("calcul", {
      nom: "Calculs",
      titre: "Nombre de calculs de la série (avec aide : deux de moins)",
      valeurs: this.VALEURS,
      defaut: 6,
    });
    ProcedurePanneau.options();
    const data = this.preparer(),
      reg = this.reglages(),
      lance = RitSerie.arme("calcul") && reg.minuteur > 0;
    const cartes = data.cartes.map(carte => ritCarteCalcul(carte, contexte.aide)),
      exemple = ritCarteCalcul(data.exemple);
    RitCartes.monter($("#ritZone"), {
      remplace: true,
      taillePolice: cartes.length > 9 ? 2 : 2.3,
      memo: "calcul",
      lignes: true,
      chrono: lance ? { duree: reg.minuteur } : null,
      plan: () => RitSerie.plan({ titre: "Calcul mental", grille: cartes.length }),
      // la fiche des réponses de la série, à imprimer
      corrige: () =>
        RitSerie.corrige({
          titre: "Calcul mental",
          grille: data.cartes.map(carte => nombreALaFrancaise(carte.reponse)),
        }),
      tete: `<div class="rituelCalculTete"><div class="rituelCalculObjectif"><span class="rituelCalculEtiquette">${config.mode === "revoir" ? "Révisions" : "Objectif"}</span>${config.mode === "revoir" ? "Retrouver et choisir parmi les procédures déjà enseignées" : esc(defaut.nom)}</div>
        ${ProcedurePanneau.bouton(id)}
        ${config.mode === "apprendre" ? `<div class="rituelCalculExemple"><span class="rituelCalculEtiquette">Exemple expliqué</span>${exemple.reponse}<small>${exemple.explication}</small></div>` : config.mode === "entrainer" ? `<details class="rpModele"><summary>Un exemple pour aider</summary>${exemple.reponse}<small>${exemple.explication}</small></details>` : ""}
        ${data.limite && data.jusqua > data.limite ? `<div class="rpAppui rpLim">« Nombres jusqu'à ${nombreALaFrancaise(data.limite)} » est trop petit pour ${config.mode === "revoir" ? "ces objectifs" : "cet objectif"} : cette série va jusqu'à ${nombreALaFrancaise(data.jusqua)}.</div>` : ""}
        ${contexte.aide ? `<div class="rpAppui">Appui : ${esc(defaut.pre)} · Jetons, doigts ou trace intermédiaire possibles selon le calcul.</div>` : ""}
        ${ritPalier() === "expert" ? '<div class="rpAppui">Après la recherche : comparer deux démarches, dire laquelle convient aux nombres et vérifier.</div>' : ""}</div>`,
      cartes,
      /** Tire une nouvelle série d'opérations et redessine. */
      regen: () => {
        RitMemo.oublier("calcul");
        RitSerie.armer("calcul");
        this.rendre();
        progression.controles();
      },
      /** Imprime la série d'opérations. */
      imprimer: () =>
        ritImprimerCartes({
          titre: "Calcul mental · " + data.nom,
          consigne: "Calcule, puis vérifie.",
          cartes,
          tete: config.mode === "apprendre" ? `<p>Exemple : ${exemple.reponse}</p>` : "",
        }),
    });
    if (lance) RitCartes.chrono(); // le minuteur part avec la nouvelle série
    ProcedurePanneau.brancher(id);
    progression.fiche("calcul");
  },
};

export { RitCalcul };
