// couvre: lecture/syllabaire-donnees.js lecture/graphemes-etudies.js lecture/syllabes-blocs.js lecture/syllabes-lexique.js lecture/syllabes-donnees.js lecture/syllabes-unites.js lecture/syllabes.js
/* Syllabes (lecture/syllabes.js) : découpage en syllabes écrites ou orales, lettres muettes, corrections de l'enseignant. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import "../../src/lecture/syllabes-unites.js"; // une partie de Syllabes : elle se déclare en se chargeant
import { GraphemesEtudies } from "../../src/lecture/graphemes-etudies.js";
import { ATTAQUES, PROGRESSION_EDUSCOL, syllabeAEviter, VOYELLES } from "../../src/lecture/syllabaire-donnees.js";
import { syllabesDuTexte } from "../../src/lecture/syllabes-blocs.js";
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
    pied: "pied",
    bouteille: "bou-teil-le",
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
bloc("« ed », « ef », « ec », « es », « et » écrivent le son é ou è : rien n'y est muet", () => {
  for (const mot of ["les", "des", "mes", "tes", "ses", "ces", "es", "est", "et", "pied", "clef", "bec"])
    egal(note(mot), mot);
  egal(note("pieds"), "pied(s)");
  egal(note("jouet"), "jou-et");
  egal(note("jouets"), "jou-et(s)");
  egal(note("respect"), "res-pec(t)");
  egal(note("nerf"), "ner(f)", "« erf » : le f, lui, ne s'entend pas");
});
bloc("familles corrigées contre le dictionnaire Lexique", () => {
  const attendu = {
    grenouille: "gre-nouil-le",
    caillou: "cail-lou",
    travailler: "tra-vail-ler",
    parapluie: "pa-ra-plui(e)",
    construire: "cons-trui-re",
    femmes: "fem-me(s)",
    compter: "com(p)-ter",
    baptiser: "ba(p)-ti-ser",
    bonheur: "bon-(h)eur",
    imprudent: "im-pru-den(t)",
    pingouin: "pin-gouin",
    nuage: "nu-a-ge",
    nuit: "nui(t)",
    paiement: "pai(e)-men(t)",
    "quelqu'un": "quel-qu'un",
  };
  for (const [mot, attendue] of Object.entries(attendu)) egal(note(mot), attendue, mot);
});
bloc(
  "blocs Lecture Piano : une fin en « ille », « ette », « esse »… d'un seul tenant ; une correction l'emporte",
  () => {
    const enBlocs = (mot, reglages = {}) =>
      syllabesDuTexte(mot, { blocs: true, ...reglages })
        .map(({ syl }) => Syllabes.versNotation(syl))
        .join(" ");
    const attendu = {
      feuille: "feuille",
      Grenouilles: "Gre-nouille(s)",
      brindille: "brin-dille",
      omelette: "o-me-lette",
      politesse: "po-li-tesse",
      pomme: "pom-me",
      caillou: "cail-lou",
      "l'abeille": "l'a-beille",
      tomate: "to-ma-te",
    };
    for (const [mot, attendue] of Object.entries(attendu)) egal(enBlocs(mot), attendue, mot);
    egal(enBlocs("omelette", { corrections: { omelette: "o-me-let-te" } }), "o-me-let-te");
    egal(enBlocs("omelette", { oral: true }), note("omelette", [], true));
  }
);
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
bloc("graphèmes étudiés : cochés un par un, ou d'un coup jusqu'à une étape, qui remplace la liste", () => {
  egal(GraphemesEtudies.aDesCoches(), false, "aucun au départ");
  GraphemesEtudies.basculer("ou");
  GraphemesEtudies.basculer("a");
  egal([...GraphemesEtudies.coches()], ["ou", "a"]);
  GraphemesEtudies.basculer("ou");
  egal([...GraphemesEtudies.coches()], ["a"]);
  GraphemesEtudies.basculer("ou");
  GraphemesEtudies.cocherJusqua(2);
  egal([...GraphemesEtudies.coches()], ["a", "é", "i", "y"], "« ou », plus loin dans la progression, est décoché");
  GraphemesEtudies.cocherJusqua(PROGRESSION_EDUSCOL.length + 5);
  egal(GraphemesEtudies.coches().size, new Set(PROGRESSION_EDUSCOL.flatMap(etape => etape.graphemes)).size);
});

bloc("syllabaire : un mot grossier ou moqueur n'est jamais tiré, quelle que soit son écriture", () => {
  // les mots à refuser, découpés comme le syllabaire les tire
  const refuses = [
    ["b", "i", "t", "e"],
    ["b", "y", "t", "eu"],
    ["p", "u", "t", "ain"],
    ["p", "é", "d", "é"],
    ["p", "ai", "d", "ei"],
    ["n", "i", "ch", "on"],
    ["n", "i", "qu", "e"],
    ["n", "y", "k", "é"],
    ["k", "on"],
    ["c", "on", "n", "e"],
    ["n", "a", "z", "i"],
    ["b", "ai", "s", "é"],
    ["p", "i", "s", "e"],
    ["s", "u", "c", "e"],
    ["gu", "eu", "l"],
    ["k", "u", "l"],
    ["s", "a", "l", "eau"],
  ];
  egal(
    refuses.filter(mot => !syllabeAEviter(mot)).map(mot => mot.join("")),
    [],
    "encore tirés"
  );
  // les syllabes et les mots voisins par l'écriture, qui doivent rester tirés
  const utiles = [
    "que",
    "pè",
    "pai",
    "bi",
    "te",
    "sain",
    "gel",
    "nu",
    "peau",
    "gomme",
    "bébé",
    "moto",
    "bijou",
    "zéro",
  ];
  egal(
    utiles.filter(mot => syllabeAEviter([mot])),
    [],
    "refusés à tort"
  );
});
bloc("syllabaire : la liste à éviter ne prive la classe que de quelques syllabes simples", () => {
  const simples = ATTAQUES.flatMap(attaque => VOYELLES.map(voyelle => [attaque, voyelle]));
  egal(
    simples.filter(syllabeAEviter).map(syllabe => syllabe.join("")),
    ["cu", "con", "ku", "kon", "quu", "queu", "quon"]
  );
});
