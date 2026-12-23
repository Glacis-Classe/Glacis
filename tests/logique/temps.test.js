// couvre: coeur/page.js coeur/temps.js
/* Heures et dates (coeur/temps.js) : ce que lisent l'emploi du temps, la journée et les fichiers du dossier. */
import "./page-vide.mjs";
import { bloc, egal } from "./verifications.mjs";
import { esc, imageIntegree } from "../../src/coeur/page.js";
import { dateTexte, heureTexte, maintenant, minutesDepuisMinuit, plage, texteDeLaDate } from "../../src/coeur/temps.js";

bloc("heure simulée par ?t=", () => {
  egal(texteDeLaDate(maintenant()), "2026-11-05");
  egal(maintenant().getHours(), 10);
});
bloc("iso : date locale, sur deux chiffres", () => {
  egal(texteDeLaDate(new Date(2026, 0, 3)), "2026-01-03");
  egal(texteDeLaDate(new Date(2026, 11, 31, 23, 59)), "2026-12-31");
});
bloc("hm : « HH:MM » → minutes", () => {
  egal(minutesDepuisMinuit("08:30"), 510);
  egal(minutesDepuisMinuit("16:30"), 990);
  egal(minutesDepuisMinuit("0:05"), 5);
});
bloc("heureTexte : minutes → « 8 h 30 »", () => {
  egal(heureTexte(510), "8 h 30");
  egal(heureTexte(605), "10 h 05");
  egal(heureTexte(minutesDepuisMinuit("13:00")), "13 h 00");
});
bloc("plage d'une activité", () => egal(plage({ debut: "09:00", fin: "09:45" }), "9 h 00 – 9 h 45"));
bloc("dateTexte : 1er du mois, jour et mois en lettres", () => {
  egal(dateTexte(new Date(2026, 10, 1)), "dimanche 1er novembre 2026");
  egal(dateTexte(new Date(2026, 10, 5)), "jeudi 5 novembre 2026");
});
bloc("esc : texte sûr dans une page", () => egal(esc('<b a="1">&'), "&lt;b a=&quot;1&quot;&gt;&amp;"));
bloc("imageIntegree : seules les images intégrées passent (fichier envoyé par un collègue)", () => {
  egal(imageIntegree("data:image/png;base64,iVBORw0KGgo="), "data:image/png;base64,iVBORw0KGgo=");
  egal(imageIntegree("data:image/svg+xml;base64,PHN2Zz4="), "data:image/svg+xml;base64,PHN2Zz4=");
  for (const adresse of [
    "https://exemple.fr/a.png",
    "javascript:alert(1)",
    "data:text/html;base64,PGI+",
    'data:image/png;base64,AA"onerror="x',
    null,
    12,
  ])
    egal(imageIntegree(adresse), "", String(adresse));
});
