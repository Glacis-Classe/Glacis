/* Fluence en calcul (rituel) : rappeler des faits numériques déjà enseignés (égalités à trou), avec ou sans chronométrage ;
   la série est tirée dans les objectifs de la période.
   Couche : fonctions (rituels/).
   Données : lit la progression (RitProgression : période, limite) et les réglages des rituels ; écrit la série gardée (RitMemo)
     et le nombre de questions (ritRegler).
   Accroches : aucune.
   Pourquoi ainsi : sorti de rituels-multi-niveaux.js, un fichier par rituel ; le calcul mental explicité (rituel-calcul.js)
     en reprend la série.
     Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */

import { $, html } from "../coeur/page.js";
import { ritPalier } from "./rituels-multi-niveaux.js";
import { Rituels } from "./onglet-rituels.js";
import { ritImprimerCartes, RitMemo } from "./garder-imprimer.js";
import { RitSerie } from "./serie-de-cartes.js";
import { RitProgression, ritSerieFluence } from "./progression.js";
import { RitCartes } from "./cartes-des-rituels.js";

/** Les tâches de fluence offertes à un niveau : addition seule en GS, avec les procédures en CP, avec la multiplication au-delà.
 *  @param {string} niveau @returns {string[]} */
const tachesDuNiveau = niveau => {
  if (niveau === "GS") return ["addition"];
  return niveau === "CP" ? ["addition", "procedure"] : ["addition", "multiplication", "procedure"];
};
/** Le rituel de fluence en calcul : égalités à trou en temps limité ou non, sur des faits déjà enseignés. */
const RitFluence = {
  preparer(...suite) {
    return RitProgression.sousLimite(() => this.preparerSerie(...suite));
  },
  VALEURS: [8, 10, 12, 16, 20, 24],
  /* nombre d'égalités (socle commun, 24 par défaut) ; avec aide, la moitié (au moins 4) */
  nombre() {
    const choisi = RitSerie.reglages("fluence").n,
      n = this.VALEURS.includes(choisi) ? choisi : 24;
    return ritPalier() === "etaye" ? Math.max(4, Math.round(n / 2)) : n;
  },
  /** La tâche de fluence du niveau : addition, multiplication ou procédure. */
  tache(config = RitProgression.config(), contexte = RitProgression.contexte()) {
    const tachesPossibles = tachesDuNiveau(contexte.niveau);
    return tachesPossibles.includes(config.fluTache) ? config.fluTache : "addition";
  },
  /* la clé de la série en mémoire (RitMemo) : tâche, portée, nombre d'égalités (aussi pour les séances) */
  cle(tache = this.tache()) {
    return [tache, RitProgression.scope("fluence"), this.nombre()].join("|");
  },
  /** Prépare la série d'égalités à trous (gardée en mémoire tant que la clé ne change pas). */
  preparerSerie() {
    const progression = RitProgression,
      contexte = progression.contexte(),
      tache = this.tache(progression.config(), contexte);
    return RitMemo.prendre("fluence", this.cle(tache), () => ritSerieFluence(tache, contexte, this.nombre()));
  },
  /* tâche, durée et contexte de la progression qui décident de ce que montre le rituel */
  reglages() {
    const progression = RitProgression,
      config = progression.config(),
      contexte = progression.contexte(),
      taches = tachesDuNiveau(contexte.niveau);
    const tache = taches.includes(config.fluTache) ? config.fluTache : "addition",
      duree = contexte.niveau === "GS" ? 0 : (config.fluDuree ?? 0);
    return {
      moduleProgression: progression,
      reglagesRituel: config,
      ctx: contexte,
      taches,
      tacheChoisie: tache,
      dureeChoisie: duree,
    };
  },
  /* la barre d'options : tâche, temps, tables (multiplication) et nombre d'égalités */
  options({
    moduleProgression: progression,
    reglagesRituel: config,
    ctx: contexte,
    taches,
    tacheChoisie: tache,
    dureeChoisie: duree,
  }) {
    // les tâches offertes dépendent du niveau ; pas de chrono en grande section ; les tables ne se choisissent que pour la multiplication
    const libellesTaches = {
      addition: "Faits additifs",
      multiplication: "Faits multiplicatifs",
      procedure: "Procédure travaillée",
    };
    const durees =
      contexte.niveau === "GS"
        ? [[0, "Sans chrono"]]
        : [
            [0, "Sans chrono"],
            [60, "1 minute"],
            [180, "3 minutes"],
          ];
    $("#ritOpts").innerHTML =
      html`<label>Tâche <select id="rfTache">${taches.map(proposee => html`<option value="${proposee}"${proposee === tache ? html` selected` : ""}>${libellesTaches[proposee]}</option>`)}</select></label>
      <label>Temps <select id="rituelFluenceDuree">${durees.map(([valeur, libelle]) => html`<option value="${valeur}"${valeur === duree ? html` selected` : ""}>${libelle}</option>`)}</select></label>
      ${tache === "multiplication" ? html`<label>Tables <select id="rfTables"><option value="selection">Sélection : ${config.tables.join(", ")}</option>${[2, 3, 4, 5, 6, 7, 8, 9, 10].map(valeur => html`<option value="${valeur}">${valeur}</option>`)}<option value="toutes">Toutes les tables (2 à 10)</option></select></label>` : ""}`;
    // changer un réglage l'enregistre dans la progression, puis on redessine
    $("#rfTache").onchange = e => {
      progression.modifier(reglages => (reglages.fluTache = e.target.value));
      Rituels.rendre();
    };
    $("#rituelFluenceDuree").onchange = e => {
      progression.modifier(reglages => (reglages.fluDuree = +e.target.value));
      Rituels.rendre();
    };
    // choisir une table, ou « toutes » (de 2 à 10), remplace les tables cochées dans la fiche ; « Sélection » ne change rien
    $("#rfTables")?.addEventListener("change", e => {
      if (e.target.value === "selection") return;
      progression.modifier(
        reglages => (reglages.tables = e.target.value === "toutes" ? [2, 3, 4, 5, 6, 7, 8, 9, 10] : [+e.target.value])
      );
      Rituels.rendre();
    });
    // le nombre d'égalités se règle par le module commun des séries (RitSerie)
    RitSerie.options("fluence", {
      nom: "Égalités",
      titre: "Nombre d’égalités de la série (avec aide : la moitié)",
      valeurs: this.VALEURS,
      defaut: 24,
      minuteur: false,
    });
    $("#rituelFluenceDuree").title =
      "Le temps choisi part avec chaque nouvelle série (le dé) ; « Top départ » le relance";
  },
  /* le pied de la série : repère de fin d'année quand il s'applique, sinon la précision qui convient */
  pied(contexte, config, tache, duree) {
    let pied = "Contenus déjà enseignés · correction collective, sans classement.";
    const ligne = { CP: [8, null, 9], CE1: [12, 8, 12], CE2: [15, 12, 15] }[contexte.niveau],
      i = ["addition", "multiplication", "procedure"].indexOf(tache);
    if (
      ligne?.[i] &&
      duree === (tache === "procedure" ? 180 : 60) &&
      tache !== "procedure" &&
      !(contexte.niveau === "CP" && contexte.periode <= 2) &&
      (tache !== "multiplication" || [2, 3, 4, 5, 6, 7, 8, 9, 10].every(table => config.tables.includes(table)))
    )
      pied += ` Repère de fin de ${contexte.niveau} : ${ligne[i]} faits justes en 1 minute ; il ne décrit pas le début d'année.`;
    else if (tache === "multiplication")
      pied += " Tables sélectionnées : entraînement, sans comparaison au repère national.";
    else if (tache === "procedure")
      pied +=
        " Le choix d’une procédure unique ne constitue pas le protocole national des calculs variés en trois minutes.";
    if (contexte.niveau === "GS")
      pied =
        "Jeu de quantités : pas de seuil de vitesse en maternelle. Privilégier les situations orales et les manipulations.";
    return pied;
  },
  /** Dessine le rituel de fluence : options, série et pied de page. */
  rendre() {
    const parametres = this.reglages(),
      { ctx: contexte, reglagesRituel: config, tacheChoisie: tache, dureeChoisie: duree } = parametres;
    this.options(parametres);
    const cartes = this.preparer(),
      lance = RitSerie.arme("fluence") && duree > 0;
    const pied = this.pied(contexte, config, tache, duree);
    RitCartes.monter($("#ritZone"), {
      cartes,
      remplace: true,
      memo: "fluence",
      lignes: true,
      ...(duree ? { chrono: { duree } } : {}),
      pied,
      /** Tire une nouvelle série d'égalités et redessine. */
      regen: () => {
        RitMemo.oublier("fluence");
        RitSerie.armer("fluence");
        Rituels.rendre();
      },
      plan: () => RitSerie.plan({ titre: "Fluence", grille: cartes.length, valeurs: [4, 6, 8, 10, 12, 16, 20, 24] }),
      /** La fiche corrigée de la série. */
      corrige: () =>
        RitSerie.corrige({
          titre: "Fluence",
          grille: cartes.map(carte => (String(carte.reponse).match(/<b>(.*?)<\/b>/) || [, carte.reponse])[1]),
        }),
      /** Imprime la série d'égalités. */
      imprimer: () =>
        ritImprimerCartes({
          titre:
            "Fluence · " + { addition: "addition", multiplication: "multiplication", procedure: "procédure" }[tache],
          consigne: "Écris le nombre manquant.",
          cartes,
          pied: duree ? `${duree / 60} minute(s)` : "Sans chronométrage",
        }),
    });
    if (lance) RitCartes.chrono(); // le temps choisi part avec la nouvelle série
  },
};

export { RitFluence };
