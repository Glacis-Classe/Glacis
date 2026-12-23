// couvre: coeur/construction.js coeur/page.js coeur/temps.js journee/edt-modele.js journee/edt-excel.js journee/edt-excel-grille.js
/* Lecture d'un emploi du temps venu d'Excel (journee/edt-excel.js) : heures, plages, cases, grille. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { EdtXlsx } from "../../src/journee/edt-excel.js";
import "../../src/journee/edt-excel-grille.js";

Store.memoire.eleves = { liste: [], niveaux: ["CP"] }; // une classe d'un seul niveau (eleves/eleves-et-appel.js)
bloc("heure Excel (fraction de journée) → « HH:MM »", () => {
  egal(EdtXlsx.heure(0.354166666), "08:30");
  egal(EdtXlsx.heure(0.6875), "16:30");
  egal(EdtXlsx.heure(0), null);
});
bloc("plages écrites de plusieurs façons", () => {
  egal(EdtXlsx.plage("8h30 - 9h15"), { debut: "08:30", fin: "09:15" });
  egal(EdtXlsx.plage("08:30–09:15"), { debut: "08:30", fin: "09:15" });
  egal(EdtXlsx.plage("10h"), { debut: "10:00" });
  egal(EdtXlsx.plage(""), null);
  egal(EdtXlsx.plage("Récréation"), null);
});
bloc("casse : un titre tout en majuscules, sigles gardés", () => {
  egal(EdtXlsx.casse("MATHÉMATIQUES"), "Mathématiques");
  egal(EdtXlsx.casse("EPS"), "EPS");
  egal(EdtXlsx.casse("LECTURE CP"), "Lecture CP");
  egal(EdtXlsx.casse("Lecture"), "Lecture");
});
bloc("case de grille : deux activités dans la même case", () => {
  egal(
    EdtXlsx.caseGrille("Rituels\n9h00 - 9h30 Lecture", "08:30", "09:30").map(creneau => [
      creneau.debut,
      creneau.fin,
      creneau.titre,
    ]),
    [
      ["08:30", "09:00", "Rituels"],
      ["09:00", "09:30", "Lecture"],
    ]
  );
});
bloc("grille : jours en colonnes, plages dans la première colonne", () => {
  const grille = EdtXlsx.grille(
    [
      ["", "Lundi", "Mardi", "Jeudi", "Vendredi"],
      ["8h30 - 9h00", "Rituels", "Rituels", "Rituels", "Rituels"],
      ["9h00 - 10h00", "Lecture", "Maths", "Lecture", "EPS"],
      ["10h00 - 10h15", "Récréation", "Récréation", "Récréation", "Récréation"],
    ],
    "Feuil1"
  );
  vrai(grille, "grille reconnue");
  egal(Object.keys(grille.jours), ["lundi", "mardi", "jeudi", "vendredi"]);
  egal(
    grille.jours.lundi.map(creneau => [creneau.debut, creneau.fin, creneau.titre]),
    [
      ["08:30", "09:00", "Rituels"],
      ["09:00", "10:00", "Lecture"],
      ["10:00", "10:15", "Récréation"],
    ]
  );
  egal(grille.jours.vendredi[1].titre, "EPS");
});
bloc("une feuille sans jours n'est pas une grille", () =>
  egal(
    EdtXlsx.grille(
      [
        ["a", "b"],
        ["8h30", "x"],
      ],
      "F"
    ),
    null
  )
);
