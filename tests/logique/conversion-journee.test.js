// couvre: coeur/version.js coeur/page.js coeur/temps.js coeur/messages.js coeur/noms-des-formats.js coeur/empreinte.js coeur/conversion-noms.js coeur/journal-erreurs.js
/* Conversion des noms du groupe « journée » : une donnée écrite avec les anciens noms courts est relue avec les noms
   entiers de la vraie table (journal des erreurs, widgets de l'Accueil, culture du jour, journal des actions de
   l'assistant) ; idempotente. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { ConversionNoms } from "../../src/coeur/conversion-noms.js";
import { JournalErreurs } from "../../src/coeur/journal-erreurs.js";

// une donnée ancienne s'écrit ici comme dans son fichier, en texte JSON : ses noms courts ne sont pas ceux du code
const ancienne = texte => JSON.parse(texte);

bloc("journal des erreurs : un journal écrit avec les anciens noms est relu avec les nouveaux", () => {
  localStorage.setItem(
    JournalErreurs.cle,
    '[{"d":"2026-12-01T10:00:00.000Z","t":"erreur","m":"panne","o":"ligne 1:1","n":3}]'
  );
  const attendu = [
    { date: "2026-12-01T10:00:00.000Z", type: "erreur", message: "panne", endroit: "ligne 1:1", nombre: 3 },
  ];
  egal(JournalErreurs.liste(), attendu);
  egal(JournalErreurs.liste(), attendu, "relu une seconde fois : rien ne change");
  JournalErreurs.noter("erreur", "panne", "ligne 1:1");
  egal(JournalErreurs.liste()[0].nombre, 4, "la même erreur répétée : le compteur monte");
  vrai(!localStorage.getItem(JournalErreurs.cle).includes('"m":'), "réécrit avec les nouveaux noms");
});
bloc("journal des erreurs : la dernière erreur vue, écrite avec les anciens noms, reste reconnue", () => {
  localStorage.setItem(
    JournalErreurs.cle,
    '[{"d":"a","t":"erreur","m":"un","o":""},{"d":"b","t":"erreur","m":"deux","o":""}]'
  );
  localStorage.setItem(JournalErreurs.cle + "-vu", '{"d":"a","m":"un","o":""}');
  egal(
    JournalErreurs.nouvelles().map(erreur => erreur.message),
    ["deux"]
  );
  JournalErreurs.marquerVu();
  egal(JournalErreurs.nouvelles(), [], "marquée vue avec les nouveaux noms");
  localStorage.removeItem(JournalErreurs.cle);
  localStorage.removeItem(JournalErreurs.cle + "-vu");
});
bloc("culture du jour : les décalages écrits « d » sont relus « decalages »", () => {
  const prefs = ConversionNoms.convertir(
    "dossier:prefs",
    ancienne('{"accueil": {"version": 1, "culture": {"jour": "2026-11-13", "d": {"cejour": 1}}}}')
  ).valeur;
  egal(prefs.accueil.culture, { jour: "2026-11-13", decalages: { cejour: 1 } });
  egal(ConversionNoms.convertir("dossier:prefs", prefs).change, false, "idempotente");
});
bloc("widgets de l'Accueil et journal des actions : anciens noms relus avec les nouveaux", () => {
  const prefs = ConversionNoms.convertir(
    "dossier:prefs",
    ancienne(
      '{"accueil": {"version": 1, "widgets": [{"t": "minuteur", "x": 1, "y": 1, "taille": "moyen"}]}, "actions": {"journal": [{"n": 1, "t": "2026-12-01T10:00:00.000Z"}]}}'
    )
  ).valeur;
  egal(prefs.accueil.widgets, [{ type: "minuteur", x: 1, y: 1, taille: "moyen" }]);
  egal(prefs.actions.journal, [{ n: 1, date: "2026-12-01T10:00:00.000Z" }]);
  egal(ConversionNoms.convertir("dossier:prefs", prefs).change, false, "idempotente");
});
bloc("zoom des documents et alertes d'import Excel : anciens noms relus avec les nouveaux", () => {
  const prefs = ConversionNoms.convertir(
    "dossier:prefs",
    ancienne('{"docZoom": {"documents/fiche.pdf": {"mode": "libre", "z": 1.25}}}')
  ).valeur;
  egal(prefs.docZoom["documents/fiche.pdf"], { mode: "libre", zoom: 1.25 });
  const edt = ConversionNoms.convertir(
    "dossier:edt",
    ancienne('{"alertes": [{"f": "Semaine", "n": 4, "m": "icône inconnue"}]}')
  ).valeur;
  egal(edt.alertes, [{ feuille: "Semaine", n: 4, message: "icône inconnue" }]);
  egal(ConversionNoms.convertir("dossier:edt", edt).change, false, "idempotente");
});
