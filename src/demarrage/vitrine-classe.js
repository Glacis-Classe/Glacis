/* Vitrine, partie : les noms de la classe (journée, élèves, résultats, documents, aide…), montrés dans window.Glacis.
   Couche : haut (demarrage/). Emploie les modules dont les scénarios ont besoin ; seul demarrage/vitrine.js l'emploie.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : écrit par build/vitrine.py (jamais à la main), comme demarrage/vitrine.js qui réunit les parties. */
import { AideAssistant } from "../accompagnement/assistant-tutoriels.js";
import { Assistant } from "../accompagnement/assistant.js";
import { Demonstration } from "../accompagnement/demonstration.js";
import { DossierMemoire } from "../accompagnement/dossier-en-memoire.js";
import { Raccourcis } from "../accompagnement/raccourcis.js";
import { Recherche } from "../accompagnement/recherche.js";
import { ouvrirReglages, RubriquesReglages } from "../accompagnement/reglages.js";
import { Reperes, Tour } from "../accompagnement/visites-guidees.js";
import { APPLIS_INTEGREES } from "../applis/applis-lancement.js";
import { Applis } from "../applis/applis.js";
import { ajouterJours, Calendrier, dateDuTexte, lundiDe, VueCal } from "../calendrier/calendrier.js";
import { boucle, Depart } from "./demarrage.js";
import { Reinit } from "./reinitialisation.js";
import { Docs, Pdf, Visionneuse } from "../documents/documents.js";
import { ExportPdf } from "../documents/export-pdf.js";
import { FenDoc } from "../documents/fenetre-document.js";
import { A4 } from "../documents/fiche-a4.js";
import { odtHtml } from "../documents/odt-html.js";
import { Presentation } from "../documents/presentation.js";
import { docxHtml } from "../documents/word-html.js";
import { Appel, appelDe, basculerAbsent, ecrireAppel } from "../eleves/appel.js";
import { Cantine } from "../eleves/cantine.js";
import { Classe } from "../eleves/classe.js";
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
import { iconeDuMetier, METIERS_ILLUSTRES } from "../eleves/metiers-images.js";
import { Metiers } from "../eleves/metiers.js";
import { ongletEleves, PanneauAppel } from "../eleves/panneau-eleves.js";
import { chercherDansLesTextes } from "../eleves/prenom-dans-les-textes.js";
import { Tirage } from "../eleves/tirage.js";
import { Notes } from "../entete/notes.js";
import { Rappels, Sonnerie } from "../entete/rappels.js";
import { ArchivesCJ } from "../journee/archives-cahier-journal.js";
import { entreeBilan, noterBilan } from "../journee/bilan-du-jour.js";
import { CahierJournalWord } from "../journee/cahier-journal-word.js";
import { CahierJournal, EditeurPlan } from "../journee/cahier-journal.js";
import { ConfigClasse } from "../journee/configuration-classe.js";
import { Autonomie } from "../journee/cours-double.js";
import { CULTURE_DOMAINES, CULTURE_FAITS, CULTURE_JOURNEES } from "../journee/culture-ephemeride.js";
import { CULTURE_OEUVRES, CULTURE_QTYPES, CULTURE_TYPES } from "../journee/culture-oeuvres.js";
import { Apercu, Deroule, etatJournee } from "../journee/deroule.js";
import { EdtXlsx } from "../journee/edt-excel.js";
import {
  assurerIdsCreneaux,
  creneaux,
  filPrincipal,
  pisteNiveau,
  planComplet,
  planDuJour,
  semaineAB,
} from "../journee/edt-modele.js";
import { Creneaux, GlisserC } from "../journee/glisser-creneaux.js";
import { JourneeFaites } from "../journee/journee-faites.js";
import { creneauCourant, sondeEmploiDuTemps } from "../journee/moment-hors-de-l-accueil.js";
import { documentsLies, Rapport } from "../journee/rapport.js";
import { ouvrirLeCahier, reprendreLeCahier } from "../journee/relecture-du-cahier.js";
import { dessinerJournee, oublierDessinJournee, rendreJournee } from "../journee/rendu.js";
import { WidgetNotes } from "../journee/widgets-classe.js";
import { WgCarte, WgCulture, WidgetCarte, WidgetCeJour, WidgetOeuvre } from "../journee/widgets-culture.js";
import { Widgets } from "../journee/widgets.js";
import { GraphemesEtudies } from "../lecture/graphemes-etudies.js";
import { colorierOdt } from "../lecture/odt-colorier.js";
import { colorierWord } from "../lecture/word-colorier.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";
import { NoticeRangee } from "../remplacant/notice-rangee.js";
import { PanneauRemplacant } from "../remplacant/panneau-remplacant.js";
import { PROG_TOUT, RES_NIV } from "../resultats/programmes-niveaux.js";
import { Propositions, tranche, TRANCHES } from "../resultats/propositions.js";
import { ResultatsExcel, Xlsx } from "../resultats/resultats-excel.js";
import { Resultats } from "../resultats/resultats.js";
import { appliquerTheme, themeCourant, THEMES } from "../themes/themes-de-base.js";
import { Themes, THEMES_INTEGRES, THEMES_TEXTURES } from "../themes/themes-importes.js";

/** Les noms de la classe (journée, élèves, résultats, documents, aide…) que montre la vitrine. */
const VITRINE_CLASSE = {
  A4,
  absents,
  AideAssistant,
  ajouterJours,
  Apercu,
  Appel,
  appelDe,
  appliquerTheme,
  Applis,
  APPLIS_INTEGREES,
  ArchivesCJ,
  Assistant,
  assurerIdsCreneaux,
  Autonomie,
  basculerAbsent,
  boucle,
  CahierJournal,
  CahierJournalWord,
  Calendrier,
  Cantine,
  chercherDansLesTextes,
  Classe,
  colorierOdt,
  colorierWord,
  ConfigClasse,
  coursDouble,
  creneauCourant,
  Creneaux,
  creneaux,
  CULTURE_DOMAINES,
  CULTURE_FAITS,
  CULTURE_JOURNEES,
  CULTURE_OEUVRES,
  CULTURE_QTYPES,
  CULTURE_TYPES,
  dateDuTexte,
  Demonstration,
  Depart,
  Deroule,
  dessinerJournee,
  Docs,
  documentsLies,
  docxHtml,
  DossierMemoire,
  ecrireAppel,
  EditeurPlan,
  EdtXlsx,
  eleves,
  entreeBilan,
  etatJournee,
  ExportPdf,
  FenDoc,
  filPrincipal,
  GlisserC,
  GraphemesEtudies,
  iconeDuMetier,
  inscritsAuj,
  jour,
  JourneeFaites,
  lundiDe,
  Metiers,
  METIERS_ILLUSTRES,
  NIVEAUX,
  niveauxClasse,
  nomClasse,
  noterBilan,
  Notes,
  NoticeRangee,
  odtHtml,
  get ongletEleves() {
    return ongletEleves;
  },
  oublierDessinJournee,
  ouvrirLeCahier,
  ouvrirReglages,
  PanneauAppel,
  PanneauRemplacant,
  Pdf,
  pisteNiveau,
  planComplet,
  planDuJour,
  Presentation,
  PROG_TOUT,
  Propositions,
  Raccourcis,
  Rappels,
  Rapport,
  Recherche,
  Reinit,
  Remplacant,
  rendreJournee,
  Reperes,
  reprendreLeCahier,
  RES_NIV,
  Resultats,
  ResultatsExcel,
  RubriquesReglages,
  semaineAB,
  sondeEmploiDuTemps,
  Sonnerie,
  themeCourant,
  THEMES,
  Themes,
  THEMES_INTEGRES,
  THEMES_TEXTURES,
  Tirage,
  Tour,
  tranche,
  TRANCHES,
  Visionneuse,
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

export { VITRINE_CLASSE };
