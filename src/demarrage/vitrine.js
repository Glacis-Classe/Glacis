/* Vitrine : ce que la page montre d'elle-même, dans window.Glacis.
   Couche : haut (demarrage/). Emploie les modules dont les scénarios ont besoin ; personne ne l'emploie.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : esbuild fabrique le programme : chaque module garde sa portée et aucun nom n'est plus
     visible de la page. Les scénarios (tests/*.py) et la console du navigateur atteignent l'application par cet objet figé ;
     tests/vitrine.js rend ses noms accessibles tels quels dans les pages des scénarios. Écrit par build/vitrine.py (jamais
     à la main : « python3 build/vitrine.py --ajouter Nom ») : les noms qu'emploient les scénarios, rangés ; un nom réaffecté
     dans son module (let) est lu par un accesseur, pour donner sa valeur du moment. */
import { VERSION_APPLI } from "../coeur/version.js";
import { DEMO, Edition, EDITION, MC, REMPLACANT_DISPONIBLE } from "../coeur/edition.js";
import { ModeLeger } from "../coeur/mode-leger.js";
import { Crochets } from "../coeur/crochets.js";
import { demarre, demarrer, toutRafraichir } from "../coeur/application.js";
import { ORDRE_VISITE, VISITES } from "../coeur/visites.js";
import { Cadence } from "../coeur/cadence.js";
import { $, esc } from "../coeur/page.js";
import { maintenant, minutesDepuisMinuit, texteDeLaDate } from "../coeur/temps.js";
import { ICONES, svg } from "../coeur/icones.js";
import { ConversionNoms } from "../coeur/conversion-noms.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { AppliBureau } from "../coeur/appli-bureau.js";
import { ModeTBI } from "../coeur/mode-tbi.js";
import { EDT_DEFAUT } from "../coeur/donnees-par-defaut.js";
import { CHEMINS, CLES, DEFAUTS, Dossier, DossierRetenu, HorsLigne, Store } from "../coeur/stockage.js";
import { Actions } from "../coeur/actions.js";
import { enLettres } from "../coeur/nombres-en-lettres.js";
import { lireXlsx } from "../coeur/xlsx-lecture.js";
import { Dialogue } from "../coeur/dialogues.js";
import { Sauvegarde } from "../coeur/sauvegardes.js";
import { afficherVue, montrerJournee, vue } from "../coeur/vues.js";
import { MiseAJour } from "../coeur/mises-a-jour.js";
import { docxHtml } from "../documents/word-html.js";
import { Encre } from "../coeur/encre.js";
import { PB_NOMS_TYPES } from "../rituels/problemes-donnees.js";
import { GraphemesEtudies } from "../lecture/graphemes-etudies.js";
import { CPT_FORMES } from "../preparer/compteurs-formes.js";
import { ExportPdf } from "../documents/export-pdf.js";
import { ModelesEcriture } from "../preparer/modeles-ecriture.js";
import { A4 } from "../documents/fiche-a4.js";
import { PROG_TOUT, RES_NIV } from "../resultats/programmes-niveaux.js";
import { DOCK_ICONES, tuileOutil } from "../coeur/icones-outils.js";
import { ICONES_ILLUSTREES } from "../coeur/icones-illustrees.js";
import { Mouv } from "../coeur/animations.js";
import { Lanceur } from "../coeur/lanceur.js";
import {
  creerSite,
  modeLien,
  nettoyerLiens,
  ouvrirFenetre,
  rendreLiensBarre,
  Sites,
  urlCadre,
} from "../coeur/liens-barre.js";
import { appliquerTheme, themeCourant, THEMES } from "../themes/themes-de-base.js";
import { Themes, THEMES_INTEGRES, THEMES_TEXTURES } from "../themes/themes-importes.js";
import { Physique } from "../coeur/physique.js";
import { AccesRapides } from "../coeur/acces-rapides.js";
import { CadreFenetre } from "../coeur/cadre-fenetre.js";
import { Navigation } from "../coeur/navigation.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Code } from "../coeur/code-protection.js";
import { Minuteur } from "../outils/minuteur.js";
import { OutilsPerso } from "../outils/outils-perso.js";
import { BoiteOutils, Outils, OUTILS } from "../outils/outils.js";
import { ajouterJours, Calendrier, dateDuTexte, lundiDe, VueCal } from "../calendrier/calendrier.js";
import {
  absents,
  coursDouble,
  eleves,
  inscritsAuj,
  jour,
  NIVEAUX,
  niveauxClasse,
  nomClasse,
} from "../eleves/eleves-et-appel.js";
import { Cantine } from "../eleves/cantine.js";
import { Docs, Pdf, Visionneuse } from "../documents/documents.js";
import { FenDoc } from "../documents/fenetre-document.js";
import { Presentation } from "../documents/presentation.js";
import { COULEURS_NUM, reglagesNumeration, Tableau, TYPES_TAB } from "../tableaux/tableaux.js";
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
import { Geometrie } from "../tableaux/geometrie.js";
import { BANQUE_CP, BanqueImages } from "../tableaux/banque-images.js";
import { Manip, tailleCaseNiveau } from "../tableaux/manipulation.js";
import { ReglagesNum } from "../tableaux/reglages-numeration.js";
import { OutilsLignes } from "../tableaux/outils-lignes.js";
import { EncreTab } from "../tableaux/encre-tableaux.js";
import { Creneaux, GlisserC } from "../journee/glisser-creneaux.js";
import {
  assurerIdsCreneaux,
  creneaux,
  filPrincipal,
  pisteNiveau,
  planComplet,
  planDuJour,
  semaineAB,
} from "../journee/edt-modele.js";
import { Apercu, Deroule, entreeBilan, etatJournee, menuActivite, noterBilan } from "../journee/deroule.js";
import { Autonomie } from "../journee/cours-double.js";
import { EdtXlsx } from "../journee/edt-excel.js";
import { documentsLies, Rapport } from "../journee/rapport.js";
import { iconeDuMetier, METIERS_ILLUSTRES } from "../eleves/metiers-images.js";
import { Appel, appelDe, basculerAbsent, ecrireAppel } from "../eleves/appel.js";
import { Metiers } from "../eleves/metiers.js";
import { ongletEleves, PanneauAppel } from "../eleves/panneau-eleves.js";
import { Tirage } from "../eleves/tirage.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";
import { Horloge, PRES_HORLOGE } from "../outils/horloge.js";
import { Thermometre } from "../outils/thermometre.js";
import { Conversion } from "../outils/conversion.js";
import { Minute } from "../tableaux/lecture-syllabaire-minute.js";
import { Syllabaire } from "../tableaux/lecture-syllabaire.js";
import { Fluence } from "../tableaux/fluence.js";
import { Lecture } from "../tableaux/lecture.js";
import { Monnaie, PIECES } from "../outils/monnaie.js";
import { TableMult } from "../outils/table-multiplication.js";
import { Balance } from "../outils/balance.js";
import { OPS_TYPES, OpsTab } from "../tableaux/operations.js";
import { HistoTab } from "../tableaux/historique.js";
import { PAGES_COUL, PagesTab } from "../tableaux/pages-enregistrees.js";
import { Chrono } from "../outils/chronometre.js";
import { Rappels, Sonnerie } from "../entete/rappels.js";
import { Notes } from "../entete/notes.js";
import { ritPrefs, ritRegler } from "../rituels/rituels.js";
import { Profils } from "../rituels/profils-niveaux.js";
import { RitPdf } from "../rituels/pdf.js";
import { nombreALaFrancaise, ritCouleurLigne, ritNiveau } from "../rituels/rituels-multi-niveaux.js";
import { Rituels } from "../rituels/onglet-rituels.js";
import { ritImprimer, RitMemo } from "../rituels/garder-imprimer.js";
import { RitSerie } from "../rituels/serie-de-cartes.js";
import { RIT_CALCULS } from "../rituels/progression-banque.js";
import { RitProgression } from "../rituels/progression.js";
import { RitCartes } from "../rituels/cartes-des-rituels.js";
import { RitFluence } from "../rituels/rituel-fluence.js";
import { FLR_PETALES, RitFleur } from "../rituels/fleur-des-nombres.js";
import { DATE_CASES, RitDate } from "../rituels/rituel-date.js";
import { RitOrganisation } from "../rituels/organisation.js";
import { NB_CARTES, NB_CASES, RitNombre } from "../rituels/rituel-nombre.js";
import { Probleme } from "../rituels/problemes.js";
import { PbManip } from "../rituels/problemes-manipuler.js";
import { RitProblemes } from "../rituels/progression-problemes.js";
import { RitLecture } from "../rituels/rituel-lecture.js";
import { RitCalcul } from "../rituels/rituel-calcul.js";
import { RITUELS } from "../rituels/rituels-registre.js";
import { DEFI_MOT, DEFI_PHRASE } from "../rituels/rituel-mot.js";
import { Numeration } from "../outils/numeration.js";
import { Reinit } from "./reinitialisation.js";
import { JourneeFaites } from "../journee/journee-faites.js";
import { CahierJournalWord, lireCahierJournal } from "../journee/cahier-journal-word.js";
import { CahierJournal, EditeurPlan } from "../journee/cahier-journal.js";
import { Preparer } from "../preparer/preparer.js";
import { Annuler } from "../preparer/annuler.js";
import { EdtSemaine } from "../preparer/edt-semaine.js";
import { EdtChrono } from "../preparer/edt-chrono.js";
import { EdtHoraires } from "../preparer/edt-horaires.js";
import { ArchivesCJ } from "../journee/archives-cahier-journal.js";
import { CJ_TEMPS, Conjug, GenConjug } from "../preparer/conjugaison.js";
import { GenHorloges } from "../preparer/horloges.js";
import { Cartes } from "../preparer/cartes.js";
import { GenCompteurs } from "../preparer/compteurs.js";
import { GenGraphisme } from "../preparer/graphisme.js";
import { Plan } from "../preparer/plan-de-classe.js";
import { Structure } from "../preparer/structure-ecole.js";
import { Resultats } from "../resultats/resultats.js";
import { Propositions, tranche, TRANCHES } from "../resultats/propositions.js";
import { ResultatsExcel, Xlsx } from "../resultats/resultats-excel.js";
import { ConfigClasse } from "../journee/configuration-classe.js";
import { Fenetres } from "../coeur/fenetres.js";
import { Boites10, Manipuler } from "../outils/manipuler.js";
import { Droite } from "../outils/droite-graduee.js";
import { fractionLettres } from "../outils/fractions.js";
import { TabNombres } from "../outils/tableau-nombres.js";
import { BalanceNb } from "../outils/balance-nombres.js";
import { TriangleOps } from "../outils/triangle-operations.js";
import { Widgets } from "../journee/widgets.js";
import { Surcouche } from "../tableaux/surcouche.js";
import { Reglettes, rgPrefs } from "../outils/reglettes.js";
import { Comparer } from "../outils/comparer-nombres.js";
import { Projecteur } from "../outils/projecteur.js";
import { RitSeances } from "../rituels/seances.js";
import {
  creneauCourant,
  dessinerJournee,
  oublierDessinJournee,
  rendreJournee,
  sondeEmploiDuTemps,
} from "../journee/rendu.js";
import { EdtGrille } from "../preparer/edt-grille.js";
import { EdtPeriodes } from "../preparer/edt-periodes.js";
import { FichesPrep } from "../preparer/fiches-preparation.js";
import { Ressources } from "../preparer/ressources.js";
import { Apres } from "../preparer/apres-classe.js";
import { Applis } from "../applis/applis.js";
import { APPLIS_INTEGREES } from "../applis/applis-lancement.js";
import { TexteRiche } from "../atelier/texte-riche.js";
import { Imagier } from "../atelier/imagier.js";
import { AtelierBanque } from "../atelier/banque.js";
import { Atelier } from "../atelier/atelier.js";
import { WidgetNotes } from "../journee/widgets-classe.js";
import { CULTURE_DOMAINES, CULTURE_FAITS, CULTURE_JOURNEES } from "../journee/culture-ephemeride.js";
import { CULTURE_OEUVRES, CULTURE_QTYPES, CULTURE_TYPES } from "../journee/culture-oeuvres.js";
import { WgCarte, WgCulture, WidgetCarte, WidgetCeJour, WidgetOeuvre } from "../journee/widgets-culture.js";
import { Demonstration, DossierMemoire } from "../accompagnement/demonstration.js";
import { Reperes, Tour } from "../accompagnement/visites-guidees.js";
import { Raccourcis } from "../accompagnement/raccourcis.js";
import { ouvrirReglages, RubriquesReglages } from "../accompagnement/reglages.js";
import { Recherche } from "../accompagnement/recherche.js";
import { AideAssistant } from "../accompagnement/assistant-tutoriels.js";
import { Assistant } from "../accompagnement/assistant.js";
import { boucle, Depart } from "./demarrage.js";

/** Les noms de l'application que montre la vitrine (window.Glacis) : ceux qu'emploient les scénarios. */
const VITRINE = {
  $,
  A4,
  absents,
  AccesRapides,
  Actions,
  afficherVue,
  AideAssistant,
  ajouterJours,
  Annuler,
  Apercu,
  Appel,
  appelDe,
  AppliBureau,
  appliquerTheme,
  Applis,
  APPLIS_INTEGREES,
  Apres,
  ArchivesCJ,
  AspectBoites,
  Assistant,
  assurerIdsCreneaux,
  Atelier,
  AtelierBanque,
  Autonomie,
  Balance,
  BalanceNb,
  BANQUE_CP,
  BanqueImages,
  basculerAbsent,
  BoiteOutils,
  Boites10,
  boucle,
  Cadence,
  CadreFenetre,
  CahierJournal,
  CahierJournalWord,
  Calendrier,
  Cantine,
  Cartes,
  CHEMINS,
  Chrono,
  CJ_TEMPS,
  CLES,
  Code,
  Comparer,
  ConfigClasse,
  Conjug,
  Conversion,
  ConversionNoms,
  couleurDuRang,
  COULEURS_BOITES,
  COULEURS_NUM,
  coursDouble,
  CPT_FORMES,
  creerSite,
  creneauCourant,
  Creneaux,
  creneaux,
  Crochets,
  CULTURE_DOMAINES,
  CULTURE_FAITS,
  CULTURE_JOURNEES,
  CULTURE_OEUVRES,
  CULTURE_QTYPES,
  CULTURE_TYPES,
  DATE_CASES,
  dateDuTexte,
  DEFAUTS,
  DEFI_MOT,
  DEFI_PHRASE,
  get demarre() {
    return demarre;
  },
  demarrer,
  DEMO,
  Demonstration,
  Depart,
  Deroule,
  dessinCentaine,
  dessinDiz,
  dessinerJournee,
  dessinMillier,
  Dialogue,
  DOCK_ICONES,
  Docs,
  documentsLies,
  docxHtml,
  Dossier,
  DossierMemoire,
  DossierRetenu,
  Droite,
  ecrireAppel,
  EditeurPlan,
  EDITION,
  Edition,
  EDT_DEFAUT,
  EdtChrono,
  EdtGrille,
  EdtHoraires,
  EdtPeriodes,
  EdtSemaine,
  EdtXlsx,
  eleves,
  Encre,
  EncreTab,
  enLettres,
  entreeBilan,
  esc,
  etatJournee,
  ExportPdf,
  FenDoc,
  Fenetres,
  FichesPrep,
  filPrincipal,
  FLR_PETALES,
  Fluence,
  fractionLettres,
  GenCompteurs,
  GenConjug,
  GenGraphisme,
  GenHorloges,
  Geometrie,
  GlisserC,
  GraphemesEtudies,
  HistoTab,
  Horloge,
  HorsLigne,
  iconeDuMetier,
  ICONES,
  ICONES_ILLUSTREES,
  Imagier,
  ImgMonnaie,
  inscritsAuj,
  jour,
  JournalErreurs,
  JourneeFaites,
  Lanceur,
  Lecture,
  lireCahierJournal,
  lireXlsx,
  lundiDe,
  maintenant,
  Manip,
  Manipuler,
  MC,
  menuActivite,
  Metiers,
  METIERS_ILLUSTRES,
  Minute,
  minutesDepuisMinuit,
  Minuteur,
  MiseAJour,
  ModeLeger,
  ModelesEcriture,
  modeLien,
  ModeTBI,
  Monnaie,
  montrerJournee,
  Mouv,
  Navigation,
  NB_CARTES,
  NB_CASES,
  nettoyerLiens,
  NIVEAUX,
  niveauxClasse,
  nombreALaFrancaise,
  nomClasse,
  noterBilan,
  Notes,
  Numeration,
  get ongletEleves() {
    return ongletEleves;
  },
  OPS_TYPES,
  OpsTab,
  ORDRE_VISITE,
  oublierDessinJournee,
  OUTILS,
  Outils,
  OutilsLignes,
  OutilsPerso,
  ouvrirFenetre,
  ouvrirReglages,
  PAGES_COUL,
  PagesTab,
  PanneauAppel,
  Panneaux,
  PB_NOMS_TYPES,
  PbManip,
  Pdf,
  Physique,
  PIECES,
  pisteNiveau,
  Plan,
  planComplet,
  planDuJour,
  Preparer,
  PRES_HORLOGE,
  Presentation,
  Probleme,
  Profils,
  PROG_TOUT,
  Projecteur,
  Propositions,
  Raccourcis,
  Rappels,
  Rapport,
  Recherche,
  ReglagesNum,
  reglagesNumeration,
  Reglettes,
  Reinit,
  Remplacant,
  REMPLACANT_DISPONIBLE,
  rendreJournee,
  rendreLiensBarre,
  Reperes,
  RES_NIV,
  Ressources,
  Resultats,
  ResultatsExcel,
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
  RubriquesReglages,
  Sauvegarde,
  semaineAB,
  Sites,
  sondeEmploiDuTemps,
  Sonnerie,
  Store,
  Structure,
  STYLE_BOITES,
  styleBoites,
  Surcouche,
  svg,
  Syllabaire,
  Tableau,
  TableMult,
  TabNombres,
  tailleCaseNiveau,
  texteDeLaDate,
  TexteRiche,
  themeCourant,
  THEMES,
  Themes,
  THEMES_INTEGRES,
  THEMES_TEXTURES,
  Thermometre,
  Tirage,
  Tour,
  toutRafraichir,
  tranche,
  TRANCHES,
  TriangleOps,
  tuileOutil,
  TYPES_TAB,
  urlCadre,
  VERSION_APPLI,
  Visionneuse,
  VISITES,
  get vue() {
    return vue;
  },
  VueCal,
  WgCarte,
  WgCulture,
  WidgetCarte,
  WidgetCeJour,
  WidgetNotes,
  WidgetOeuvre,
  Widgets,
  Xlsx,
};

window.Glacis = Object.freeze(VITRINE);
