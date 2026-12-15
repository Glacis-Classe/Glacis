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

Store.mem.cal = structuredClone(CAL_DEFAUT);
const J = s => dateDuTexte(s);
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
      J("2026-11-02"),
      J("2026-11-03"),
      J("2026-11-04"),
      J("2026-11-05"),
      J("2026-11-06"),
      J("2026-11-07"),
      J("2026-11-08"),
    ].map(d => Calendrier.estEcole(d)),
    [true, true, false, true, true, false, false]
  );
});
bloc("vacances de la Toussaint et de Noël, bornes comprises", () => {
  egal(Calendrier.estEcole(J("2026-10-16")), true);
  egal(Calendrier.estEcole(J("2026-10-19")), false);
  egal(Calendrier.vacance(J("2026-11-01"))?.nom, "Vacances de la Toussaint");
  egal(Calendrier.estEcole(J("2026-12-18")), true);
  egal(Calendrier.vacance(J("2026-12-19"))?.nom, "Vacances de Noël");
  egal(Calendrier.estEcole(J("2027-01-04")), true);
});
bloc("jour férié : 11 novembre", () => {
  egal(Calendrier.estEcole(J("2026-11-11")), false);
  vrai(Calendrier.defaut(J("2026-11-11")).ferie, "férié nommé");
});
bloc("hors de l'année : avant la rentrée, après la sortie", () => {
  egal(Calendrier.estEcole(J("2026-08-31")), false);
  egal(Calendrier.estEcole(J("2027-07-05")), false);
});
bloc("rang du jour d'école : 1 le jour de la rentrée, 0 un jour sans école", () => {
  egal(Calendrier.rang(J(Calendrier.data().debut)), 1);
  egal(Calendrier.rang(J("2026-11-04")), 0);
  vrai(Calendrier.rang(J("2026-11-05")) > Calendrier.rang(J("2026-11-03")), "croissant");
});
bloc("jours d'école avant les vacances de Noël, aujourd'hui compris", () => {
  const r = Calendrier.avantVacances(J("2026-12-14"));
  egal(r.vac.nom, "Vacances de Noël");
  egal(r.n, 4); // lun., mar., jeu., ven.
  egal(Calendrier.avantVacances(J("2026-12-21")).n, 0);
});
bloc("un jour modifié l'emporte, puis revient au calendrier officiel", () => {
  const d = J("2026-11-04");
  Calendrier.modifier(d, j => (j.ecole = true));
  egal(Calendrier.estEcole(d), true);
  Calendrier.modifier(d, j => (j.ecole = false));
  egal(Calendrier.estEcole(d), false);
  egal(Calendrier.data().jours["2026-11-04"], undefined);
});
