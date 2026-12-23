// couvre: coeur/page.js coeur/temps.js calendrier/calendrier.js
/* Calendrier de l'année 2026-2027, zone B, semaine de 4 jours (calendrier/calendrier.js). */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import {
  ANNEE_CAL,
  ANNEE_CAL_CONNUE,
  anneeScolaire,
  CAL_DEFAUT,
  Calendrier,
  dateDuTexte,
} from "../../src/calendrier/calendrier.js";

Store.memoire.cal = structuredClone(CAL_DEFAUT);
bloc("année scolaire d'une date (bascule en août)", () => {
  egal(anneeScolaire(new Date(2026, 7, 31)), "2026-2027");
  egal(anneeScolaire(new Date(2027, 6, 2)), "2026-2027");
  egal(anneeScolaire(new Date(2026, 6, 31)), "2025-2026");
});
bloc("l'année en cours est connue (calendrier fourni)", () => {
  vrai(ANNEE_CAL_CONNUE, ANNEE_CAL);
  egal(Calendrier.data().zone, "B");
});
bloc("semaine de 4 jours : pas d'école le mercredi ni le week-end", () => {
  egal(
    [
      dateDuTexte("2026-11-02"),
      dateDuTexte("2026-11-03"),
      dateDuTexte("2026-11-04"),
      dateDuTexte("2026-11-05"),
      dateDuTexte("2026-11-06"),
      dateDuTexte("2026-11-07"),
      dateDuTexte("2026-11-08"),
    ].map(date => Calendrier.estEcole(date)),
    [true, true, false, true, true, false, false]
  );
});
bloc("vacances de la Toussaint et de Noël, bornes comprises", () => {
  egal(Calendrier.estEcole(dateDuTexte("2026-10-16")), true);
  egal(Calendrier.estEcole(dateDuTexte("2026-10-19")), false);
  egal(Calendrier.vacance(dateDuTexte("2026-11-01"))?.nom, "Vacances de la Toussaint");
  egal(Calendrier.estEcole(dateDuTexte("2026-12-18")), true);
  egal(Calendrier.vacance(dateDuTexte("2026-12-19"))?.nom, "Vacances de Noël");
  egal(Calendrier.estEcole(dateDuTexte("2027-01-04")), true);
});
bloc("jour férié : 11 novembre", () => {
  egal(Calendrier.estEcole(dateDuTexte("2026-11-11")), false);
  vrai(Calendrier.defaut(dateDuTexte("2026-11-11")).ferie, "férié nommé");
});
bloc("hors de l'année : avant la rentrée, après la sortie", () => {
  egal(Calendrier.estEcole(dateDuTexte("2026-08-31")), false);
  egal(Calendrier.estEcole(dateDuTexte("2027-07-05")), false);
});
bloc("rang du jour d'école : 1 le jour de la rentrée, 0 un jour sans école", () => {
  egal(Calendrier.rang(dateDuTexte(Calendrier.data().debut)), 1);
  egal(Calendrier.rang(dateDuTexte("2026-11-04")), 0);
  vrai(Calendrier.rang(dateDuTexte("2026-11-05")) > Calendrier.rang(dateDuTexte("2026-11-03")), "croissant");
});
bloc("jours d'école avant les vacances de Noël, aujourd'hui compris", () => {
  const avant = Calendrier.avantVacances(dateDuTexte("2026-12-14"));
  egal(avant.vac.nom, "Vacances de Noël");
  egal(avant.n, 4); // lun., mar., jeu., ven.
  egal(Calendrier.avantVacances(dateDuTexte("2026-12-21")).n, 0);
});
bloc("un jour modifié l'emporte, puis revient au calendrier officiel", () => {
  const mercredi = dateDuTexte("2026-11-04");
  Calendrier.modifier(mercredi, j => (j.ecole = true));
  egal(Calendrier.estEcole(mercredi), true);
  Calendrier.modifier(mercredi, j => (j.ecole = false));
  egal(Calendrier.estEcole(mercredi), false);
  egal(Calendrier.data().jours["2026-11-04"], undefined);
});
