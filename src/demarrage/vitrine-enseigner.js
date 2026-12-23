/* Vitrine, partie : les noms des outils pour enseigner (préparer, rituels, tableaux, outils, atelier), montrés dans window.Glacis.
   Couche : haut (demarrage/). Emploie les modules dont les scénarios ont besoin ; seul demarrage/vitrine.js l'emploie.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : écrit par build/vitrine.py (jamais à la main), comme demarrage/vitrine.js qui réunit les parties. */
import { Atelier } from "../atelier/atelier.js";
import { AtelierBanque } from "../atelier/banque.js";
import { Imagier } from "../atelier/imagier.js";
import { TexteRiche } from "../atelier/texte-riche.js";
import { BalanceNb } from "../outils/balance-nombres.js";
import { Balance } from "../outils/balance.js";
import { Chrono } from "../outils/chronometre.js";
import { Comparer } from "../outils/comparer-nombres.js";
import { Conversion } from "../outils/conversion.js";
import { Droite } from "../outils/droite-graduee.js";
import { fractionLettres } from "../outils/fractions.js";
import { Horloge, PRES_HORLOGE } from "../outils/horloge.js";
import { Boites10, Manipuler } from "../outils/manipuler.js";
import { Minuteur } from "../outils/minuteur.js";
import { Monnaie, PIECES } from "../outils/monnaie.js";
import { Numeration } from "../outils/numeration.js";
import { OutilsPerso } from "../outils/outils-perso.js";
import { BoiteOutils, Outils, OUTILS } from "../outils/outils.js";
import { Projecteur } from "../outils/projecteur.js";
import { Reglettes, rgPrefs } from "../outils/reglettes.js";
import { TableMult } from "../outils/table-multiplication.js";
import { TabNombres } from "../outils/tableau-nombres.js";
import { Thermometre } from "../outils/thermometre.js";
import { TriangleOps } from "../outils/triangle-operations.js";
import { Annuler } from "../preparer/annuler.js";
import { Apres } from "../preparer/apres-classe.js";
import { Cartes } from "../preparer/cartes.js";
import { CPT_FORMES } from "../preparer/compteurs-formes.js";
import { GenCompteurs } from "../preparer/compteurs.js";
import { CJ_TEMPS } from "../preparer/conjugaison-donnees.js";
import { Conjug } from "../preparer/conjugaison-moteur.js";
import { GenConjug } from "../preparer/conjugaison.js";
import { EdtChrono } from "../preparer/edt-chrono.js";
import { EdtGrille } from "../preparer/edt-grille.js";
import { EdtHoraires } from "../preparer/edt-horaires.js";
import { EdtPeriodes } from "../preparer/edt-periodes.js";
import { EdtSemaine } from "../preparer/edt-semaine.js";
import { FichesPrep } from "../preparer/fiches-preparation.js";
import { GenGraphisme } from "../preparer/graphisme.js";
import { GenHorloges } from "../preparer/horloges.js";
import { ModelesEcriture } from "../preparer/modeles-ecriture.js";
import { Plan } from "../preparer/plan-de-classe.js";
import { Preparer } from "../preparer/preparer.js";
import { Ressources } from "../preparer/ressources.js";
import { Structure } from "../preparer/structure-ecole.js";
import { RitCartes } from "../rituels/cartes-des-rituels.js";
import { FLR_PETALES, RitFleur } from "../rituels/fleur-des-nombres.js";
import { ritImprimer, RitMemo } from "../rituels/garder-imprimer.js";
import { Rituels } from "../rituels/onglet-rituels.js";
import { RitOrganisation } from "../rituels/organisation.js";
import { RitPdf } from "../rituels/pdf.js";
import { PB_NOMS_TYPES } from "../rituels/problemes-donnees.js";
import { PbManip } from "../rituels/problemes-manipuler.js";
import { Probleme } from "../rituels/problemes.js";
import { Profils } from "../rituels/profils-niveaux.js";
import { RIT_CALCULS } from "../rituels/progression-banque.js";
import { RitProblemes } from "../rituels/progression-problemes.js";
import { RitProgression } from "../rituels/progression.js";
import { RitCalcul } from "../rituels/rituel-calcul.js";
import { DATE_CASES, RitDate } from "../rituels/rituel-date.js";
import { RitFluence } from "../rituels/rituel-fluence.js";
import { RitLecture } from "../rituels/rituel-lecture.js";
import { DEFI_MOT, DEFI_PHRASE } from "../rituels/rituel-mot.js";
import { NB_CARTES, NB_CASES, RitNombre } from "../rituels/rituel-nombre.js";
import { nombreALaFrancaise, ritCouleurLigne, ritNiveau } from "../rituels/rituels-multi-niveaux.js";
import { RITUELS } from "../rituels/rituels-registre.js";
import { ritPrefs, ritRegler } from "../rituels/rituels.js";
import { RitSeances } from "../rituels/seances.js";
import { RitSerie } from "../rituels/serie-de-cartes.js";
import { BANQUE_CP, BanqueImages } from "../tableaux/banque-images.js";
import {
  AspectBoites,
  couleurDuRang,
  COULEURS_BOITES,
  dessinCentaine,
  dessinDiz,
  dessinMillier,
  ImgMonnaie,
  STYLE_BOITES,
  styleBoites,
} from "../tableaux/dizaines.js";
import { EncreTab } from "../tableaux/encre-tableaux.js";
import { Fluence } from "../tableaux/fluence.js";
import { Geometrie } from "../tableaux/geometrie.js";
import { HistoTab } from "../tableaux/historique.js";
import { Minute } from "../tableaux/lecture-syllabaire-minute.js";
import { Syllabaire } from "../tableaux/lecture-syllabaire.js";
import { Lecture } from "../tableaux/lecture.js";
import { Manip, tailleCaseNiveau } from "../tableaux/manipulation.js";
import { OPS_TYPES, OpsTab } from "../tableaux/operations.js";
import { OutilsLignes } from "../tableaux/outils-lignes.js";
import { PAGES_COUL, PagesTab } from "../tableaux/pages-enregistrees.js";
import { ReglagesNum } from "../tableaux/reglages-numeration.js";
import { Surcouche } from "../tableaux/surcouche.js";
import { COULEURS_NUM, reglagesNumeration, Tableau, TYPES_TAB } from "../tableaux/tableaux.js";

/** Les noms des outils pour enseigner (préparer, rituels, tableaux, outils, atelier) que montre la vitrine. */
const VITRINE_ENSEIGNER = {
  Annuler,
  Apres,
  AspectBoites,
  Atelier,
  AtelierBanque,
  Balance,
  BalanceNb,
  BANQUE_CP,
  BanqueImages,
  BoiteOutils,
  Boites10,
  Cartes,
  Chrono,
  CJ_TEMPS,
  Comparer,
  Conjug,
  Conversion,
  couleurDuRang,
  COULEURS_BOITES,
  COULEURS_NUM,
  CPT_FORMES,
  DATE_CASES,
  DEFI_MOT,
  DEFI_PHRASE,
  dessinCentaine,
  dessinDiz,
  dessinMillier,
  Droite,
  EdtChrono,
  EdtGrille,
  EdtHoraires,
  EdtPeriodes,
  EdtSemaine,
  EncreTab,
  FichesPrep,
  FLR_PETALES,
  Fluence,
  fractionLettres,
  GenCompteurs,
  GenConjug,
  GenGraphisme,
  GenHorloges,
  Geometrie,
  HistoTab,
  Horloge,
  Imagier,
  ImgMonnaie,
  Lecture,
  Manip,
  Manipuler,
  Minute,
  Minuteur,
  ModelesEcriture,
  Monnaie,
  NB_CARTES,
  NB_CASES,
  nombreALaFrancaise,
  Numeration,
  OPS_TYPES,
  OpsTab,
  OUTILS,
  Outils,
  OutilsLignes,
  OutilsPerso,
  PAGES_COUL,
  PagesTab,
  PB_NOMS_TYPES,
  PbManip,
  PIECES,
  Plan,
  Preparer,
  PRES_HORLOGE,
  Probleme,
  Profils,
  Projecteur,
  ReglagesNum,
  reglagesNumeration,
  Reglettes,
  Ressources,
  rgPrefs,
  RIT_CALCULS,
  RitCalcul,
  RitCartes,
  ritCouleurLigne,
  RitDate,
  RitFleur,
  RitFluence,
  ritImprimer,
  RitLecture,
  RitMemo,
  ritNiveau,
  RitNombre,
  RitOrganisation,
  RitPdf,
  ritPrefs,
  RitProblemes,
  RitProgression,
  ritRegler,
  RitSeances,
  RitSerie,
  RITUELS,
  Rituels,
  Structure,
  STYLE_BOITES,
  styleBoites,
  Surcouche,
  Syllabaire,
  Tableau,
  TableMult,
  TabNombres,
  tailleCaseNiveau,
  TexteRiche,
  Thermometre,
  TriangleOps,
  TYPES_TAB,
};

export { VITRINE_ENSEIGNER };
