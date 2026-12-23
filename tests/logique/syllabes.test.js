// couvre: lecture/syllabes-donnees.js lecture/syllabes-unites.js lecture/syllabes.js
/* Syllabes (lecture/syllabes.js) : découpage en syllabes écrites ou orales, lettres muettes, corrections de l'enseignant. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import "../../src/lecture/syllabes-unites.js"; // une partie de Syllabes : elle se déclare en se chargeant
import { Syllabes } from "../../src/lecture/syllabes.js";

const note = (mot, prev = [], oral = false, cor = {}) => Syllabes.versNotation(Syllabes.mot(mot, prev, oral, cor));
bloc("syllabes écrites : un mot découpé comme à l'école, lettres muettes entre parenthèses", () => {
  const attendu = {
    tomate: "to-ma-te",
    école: "é-co-le",
    crayon: "cra-yon",
    lion: "lion",
    fille: "fil-le",
    escargot: "es-car-go(t)",
    grand: "gran(d)",
    petit: "pe-ti(t)",
    pied: "pie(d)",
    bouteille: "bou-te-ille",
    chocolat: "cho-co-la(t)",
    cartable: "car-ta-ble",
    lunettes: "lu-net-te(s)",
    pommes: "pom-me(s)",
    souris: "sou-ri(s)",
    maison: "mai-son",
    château: "châ-teau",
  };
  for (const [mot, attendue] of Object.entries(attendu)) egal(note(mot), attendue, mot);
});
bloc("syllabes orales : le « e » final et les doubles consonnes se fondent", () => {
  const attendu = {
    tomate: "to-mate",
    école: "é-cole",
    table: "table",
    fille: "fille",
    pommes: "pomme(s)",
    cartable: "car-table",
    chocolat: "cho-co-la(t)",
  };
  for (const [mot, attendue] of Object.entries(attendu)) egal(note(mot, [], true), attendue, mot);
});
bloc("mots irréguliers : la notation du dictionnaire l'emporte", () => {
  egal(note("monsieur"), "mon-sieu(r)");
  egal(note("temps"), "tem(ps)");
  egal(note("doigt"), "doi(gt)");
  egal(note("sept"), "se(p)t");
  egal(note("Temps"), "Tem(ps)", "la majuscule est gardée");
  vrai(Syllabes.DICO.femme, "le dictionnaire est offert");
});
bloc(
  "« -ent » : un verbe après « ils » (ou « elles ») est muet, un nom garde son « t » : ils mangent, un argent",
  () => {
    egal(note("mangent", ["ils"]), "man-ge(nt)");
    egal(note("mangent", ["ils", "le"]), "man-ge(nt)", "un petit mot entre les deux");
    egal(note("argent", ["son"]), "ar-gen(t)");
    egal(note("vient", ["il"]), "vien(t)");
  }
);
bloc("correction de l'enseignant : tirets = coupures, parenthèses = lettres muettes", () => {
  egal(note("tomate", [], false, { tomate: "to-ma-te" }), "to-ma-te");
  egal(note("tomate", [], false, { tomate: "tom-a(te)" }), "tom-a(te)", "la notation est reprise telle quelle");
  egal(
    note("Tomate", [], false, { tomate: "to-ma-te" }),
    "To-ma-te",
    "la clé est en minuscules, les lettres du texte sont gardées"
  );
});
bloc("élision : « L'école » garde son apostrophe, une lettre à part", () => {
  const syllabes = Syllabes.mot("L'école");
  egal(syllabes[0].map(lettre => lettre.texte).join(""), "L'é");
  egal(syllabes[0][1], { texte: "'", k: "P" });
});
bloc("un texte : mots et séparateurs, le contexte est remis à zéro à chaque phrase", () => {
  const morceaux = Syllabes.texte("L'école, c'est chouette !");
  egal(
    morceaux.map(morceau => morceau.mot ?? morceau.sep),
    ["L'école", ", ", "c'est", " ", "chouette", " !"]
  );
  const mots = Syllabes.texte("Ils content. Content.").filter(morceau => morceau.mot),
    notation = morceau => Syllabes.versNotation(morceau.syl);
  egal(notation(mots[1]), "con-te(nt)", "après « ils » : un verbe");
  egal(notation(mots[2]), "Con-ten(t)", "après le point, « ils » est oublié : un adjectif");
});
bloc("ce qui n'est pas un mot de lettres reste tel quel", () => {
  egal(Syllabes.mot("CE1"), [[{ texte: "CE1", k: "X" }]]);
  egal(Syllabes.normal("L’École"), "l'école", "apostrophe droite, minuscules");
});
