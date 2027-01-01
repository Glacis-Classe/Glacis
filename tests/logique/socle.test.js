// couvre: outils/numeration-dessin.js outils/fleur-dessins.js accompagnement/raccourcis.js accompagnement/assistant-tutoriels.js
/* Socle et accompagnement : les dessins du Flash Maths et
   du matériel de numération rangés dans outils/ (dé, doigts, bâtons, blocs), les raccourcis clavier sortis du démarrage
   (touche d'une action, lettre échangée, retour aux touches d'origine), le catalogue des tutoriels coupé en six modules
   (ordre, étapes, gestes à essayer) et le moteur inscrit auprès de la classe de démonstration. Les écrans restent
   vérifiés dans le navigateur (assistant*, visite_guidee, raccourcis_perso, numeration*…). */
import "./page-glacis.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { Prefs } from "../../src/coeur/preferences.js";
import { dessinBlocs, NUM_COUL } from "../../src/outils/numeration-dessin.js";
import { dessinDuDe, flrBatons, flrDoigts } from "../../src/outils/fleur-dessins.js";
import { Demonstration } from "../../src/accompagnement/demonstration.js";
import { Raccourcis } from "../../src/accompagnement/raccourcis.js";
import { AideAssistant } from "../../src/accompagnement/assistant-tutoriels.js";
import "../../src/accompagnement/tutoriels-accueil.js";
import "../../src/accompagnement/tutoriels-tableaux.js";
import "../../src/accompagnement/tutoriels-volet.js";
import "../../src/accompagnement/tutoriels-tableaux-suite.js";
import "../../src/accompagnement/tutoriels-tableaux-fin.js";
import "../../src/accompagnement/tutoriels-atelier.js";
import "../../src/accompagnement/tutoriels-rituels-outils.js";
import "../../src/accompagnement/tutoriels-classe.js";
import "../../src/accompagnement/tutoriels-classe-outils.js";
import "../../src/accompagnement/tutoriels-reglages.js";
import "../../src/accompagnement/tutoriels-reglages-suite.js";

const occurrences = (dessin, motif) => (dessin.match(motif) || []).length;

bloc("dessins du Flash Maths : dé (deux au-delà de 6), doigts (deux mains au-delà de 5), bâtons par cinq", () => {
  egal(occurrences(dessinDuDe(5), /<circle/g), 5);
  egal(occurrences(dessinDuDe(8), /<svg/g), 2, "8 : deux dés");
  egal(occurrences(dessinDuDe(8), /<circle/g), 8);
  egal(occurrences(flrDoigts(4), /<svg/g), 1);
  egal(occurrences(flrDoigts(7), /<svg/g), 2, "7 : deux mains");
  egal(occurrences(flrBatons(5), /stroke="#d23b3b"/g), 1, "le cinquième bâton barre les quatre autres");
  egal(occurrences(flrBatons(12), /<svg/g), 3, "12 : trois paquets");
  egal(dessinDuDe(0).includes("<circle"), false, "0 : un dé vide");
});
bloc("matériel de numération : blocs du rang, rangés par paquets, couleurs du rang", () => {
  const unites = dessinBlocs(0, 12),
    dizaines = dessinBlocs(1, 3),
    centaines = dessinBlocs(2, 1),
    milliers = dessinBlocs(3, 2);
  egal(occurrences(unites.blocs, /data-bloc-numero=/g), 12);
  egal(
    [unites.largeur, unites.hauteur],
    [86, 58],
    "deux dizaines d'unités : cinq par ligne, un écart entre les dizaines"
  );
  egal([dizaines.largeur, dizaines.hauteur], [38, 90]);
  egal([centaines.largeur, centaines.hauteur], [90, 90]);
  egal([milliers.largeur, milliers.hauteur], [178, 82]);
  vrai(dizaines.blocs.includes(NUM_COUL[1][0]) && dizaines.blocs.includes(NUM_COUL[1][1]), "les dizaines en rouge");
  egal(dessinBlocs(1, 0), { largeur: 0, hauteur: 0, blocs: "" });
});
bloc("raccourcis clavier : touche d'origine, lettre échangée, l'autre touche, retour", () => {
  Store.memoire.prefs = {};
  const raccourci = id => Raccourcis.LISTE.find(candidat => candidat.id === id);
  egal(Raccourcis.touche(raccourci("journee")), "J");
  egal(Raccourcis.pour("o").id, "outils");
  egal(Raccourcis.pour("a").id, "outils", "A : l'autre touche de la boîte à outils");
  egal(Raccourcis.pour("1"), null);
  const cede = Raccourcis.regler("journee", "R");
  egal(cede.id, "rituels", "R était aux rituels");
  egal(
    [Raccourcis.touche(raccourci("journee")), Raccourcis.touche(raccourci("rituels"))],
    ["R", "J"],
    "les deux lettres sont échangées"
  );
  egal(Prefs.lire().raccourcis, { journee: "R", rituels: "J" });
  Raccourcis.regler("tableau", "A");
  egal(Raccourcis.autre(raccourci("outils")), "", "A prise ailleurs : la boîte à outils n'a plus que O");
  Raccourcis.regler("minuteur", "");
  egal(Raccourcis.touche(raccourci("minuteur")), "", "Suppr : aucune touche");
  Raccourcis.retablir();
  egal(Prefs.lire().raccourcis, undefined);
  egal(Raccourcis.touche(raccourci("journee")), "J");
});
bloc("tutoriels : catalogue en six modules, dans l'ordre d'avant, gestes à essayer posés", () => {
  const ids = AideAssistant.guides.map(guide => guide.id);
  egal(new Set(ids).size, ids.length, "aucun identifiant en double");
  egal(ids.slice(0, 4), ["journee", "apercu", "accueil", "preparer-jour"]);
  egal(ids.slice(-3), ["dock", "sites", "assistant-actions"]);
  vrai(
    ids.indexOf("blanc-bulles") > ids.indexOf("emploi-temps") &&
      ids.indexOf("appel") > ids.indexOf("outils-personnels"),
    "tableaux après Préparer, la classe après les outils"
  );
  egal(
    AideAssistant.guides.flatMap(guide => guide.etapes.filter(etape => etape.essai)).length,
    7,
    "sept étapes à essayer en démonstration"
  );
  vrai(
    AideAssistant.guides.every(guide => guide.etapes.length && AideAssistant.CATEGORIES[guide.categorie]),
    "chaque tutoriel a des étapes et une rubrique"
  );
  egal(Demonstration.tutoriels, AideAssistant, "le moteur est inscrit auprès de la démonstration");
});
