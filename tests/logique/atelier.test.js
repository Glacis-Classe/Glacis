// couvre: atelier/texte-riche.js atelier/imagier.js atelier/banque.js atelier/atelier-geometrie.js atelier/atelier-geometrie-operations.js atelier/atelier-geometrie-mesures.js atelier/atelier-word.js
/* Atelier : la logique sans écran. Texte mis en forme, imagier, outils de la banque, place de chaque chiffre d'une
   opération posée, taille qui découle du contenu et calage sur la grille. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { TexteRiche } from "../../src/atelier/texte-riche.js";
import { Imagier } from "../../src/atelier/imagier.js";
import { AtelierBanque } from "../../src/atelier/banque.js";
import { Atelier } from "../../src/atelier/atelier.js";
import "../../src/atelier/atelier-dessins.js";
import "../../src/atelier/atelier-geometrie.js";
import "../../src/atelier/atelier-geometrie-mesures.js";
import "../../src/atelier/atelier-geometrie-operations.js";
import "../../src/atelier/atelier-gestes.js";
import "../../src/atelier/atelier-gestes-ecriture.js";
import "../../src/atelier/atelier-gestes-images.js";
import "../../src/atelier/atelier-word.js";

bloc("texte mis en forme : seules les formes admises passent", () => {
  egal(
    TexteRiche.forme({
      gras: true,
      italique: "x",
      couleur: "#abc",
      surlignage: "rouge",
      taille: "12",
      police: "cursive",
    }),
    { gras: true, couleur: "#abc", taille: 12, police: "cursive" },
    "un booléen, une couleur #…, une taille de 6 à 96, une des trois polices"
  );
  egal(
    TexteRiche.forme({ taille: 3, police: "inconnue", couleur: "javascript:1" }),
    {},
    "rien d'autre ne passe dans la page"
  );
});
bloc("texte mis en forme : une forme posée sur une partie du mot, relue, puis remontée au texte", () => {
  const element = { texte: "Bonjour le monde", taille: 14 };
  const enGras = TexteRiche.appliquer(element, 0, 7, "gras", true);
  egal(enGras, [{ texte: "Bonjour", gras: true }, { texte: " le monde" }], "le texte est coupé aux positions");
  TexteRiche.ranger(element, enGras);
  egal(element.texte, "Bonjour le monde", "le texte brut ne change pas");
  egal(element.morceaux, enGras, "les morceaux sont gardés à côté");
  egal(TexteRiche.valeur(element, 0, 7, "gras"), true);
  egal(TexteRiche.valeur(element, 8, 10, "gras"), false);
  egal(TexteRiche.valeur(element, 0, 10, "gras"), undefined, "une zone qui change n'a pas de valeur commune");
  const html = TexteRiche.html(element, texte => texte);
  vrai(
    html.includes("font-weight:700") && html.includes('data-forme-du-morceau="{"gras":true}"'),
    "le morceau gras est un span"
  );
  const toutEnGras = TexteRiche.appliquer(element, 0, element.texte.length, "gras", true);
  TexteRiche.ranger(element, toutEnGras);
  egal(element.gras, true, "une forme commune à tout le texte devient le réglage du texte");
  vrai(!("morceaux" in element), "plus de morceaux");
});
bloc("texte mis en forme : le mot autour du curseur", () => {
  egal(TexteRiche.mot("l'été dernier", 3), [0, 5], "l'apostrophe fait partie du mot");
  egal(TexteRiche.mot("un deux", 4), [3, 7]);
});
bloc("imagier : le dessin d'un mot, avec ou sans couleurs", () => {
  egal(Imagier.trouver("le chat"), "chat", "l'article est ôté");
  egal(Imagier.trouver("Chats"), "chat", "le pluriel et la casse aussi");
  egal(Imagier.trouver("xyz"), null);
  vrai(Imagier.svg("chat").includes('fill="#c9cdd3"'), "en couleurs");
  vrai(
    !Imagier.svg("chat", { enNoirEtBlanc: true }).includes('fill="#c9cdd3"'),
    "à colorier : les remplissages deviennent blancs"
  );
  egal(Imagier.svg("inconnu"), "", "un dessin inconnu ne dessine rien");
  vrai(Imagier.CATS.includes("Animaux"), "les catégories");
});
bloc("banque : égalité d'une balance, un thème par niveau, outils d'écriture", () => {
  egal(
    [
      AtelierBanque.valeur("8 + 5"),
      AtelierBanque.valeur("3 × 4"),
      AtelierBanque.valeur("7 − 2"),
      AtelierBanque.valeur("1,5 + 2"),
    ],
    [13, 12, 5, 3.5]
  );
  egal(AtelierBanque.valeur("8 + ?"), null, "une case à remplir : pas de valeur");
  const avant = AtelierBanque.themes.length;
  AtelierBanque.ajouter("zz", [
    { id: "a", niveau: "CP" },
    { id: "b", niveaux: ["CP", "CE1"] },
  ]);
  egal(
    AtelierBanque.themes.slice(avant).map(theme => theme.id + "/" + theme.niveau + "/" + theme.domaine),
    ["a/CP/zz", "b-cp/CP/zz", "b-ce1/CE1/zz"],
    "un modèle donne un thème par niveau"
  );
  egal(AtelierBanque.O.calc(8, "+", 5), ["8 + 5 = ........", "8 + 5 = 13"], "la consigne et le corrigé");
  egal(AtelierBanque.O.texte(0, 4, 100, "Salut", { taille: 20 }), [
    "texte",
    0,
    4,
    100,
    0,
    { texte: "Salut", taille: 20 },
  ]);
});
/** les cases d'une opération posée, « rangée:colonne=chiffre » */
const casesEcrites = pose =>
  pose.C.map(casePosee => `${casePosee.rangee}:${casePosee.colonne}=${casePosee.chiffre}`).join(" ");
bloc("opération posée : où va chaque chiffre", () => {
  const addition = Atelier.poseOp({ operation: "+", premier: "8", second: "5", ret: true, avecResultat: true });
  egal(
    [addition.colonnes, addition.rangees, addition.rangeesRetenue],
    [3, 4, 1],
    "une rangée de retenues sous le signe"
  );
  egal(
    casesEcrites(addition),
    "1:2=8 2:2=5 2:0=+ 3:2=3 3:1=1",
    "13 s'écrit sous le trait, les unités dans la dernière colonne"
  );
  const multiplication = Atelier.poseOp({ operation: "×", premier: "23", second: "4", ret: false, avecResultat: true });
  egal(casesEcrites(multiplication), "0:3=3 0:2=2 1:3=4 1:0=× 2:3=2 2:2=9", "92 : nombres calés à droite");
  egal(
    [
      Atelier.hOp(addition, 6),
      Atelier.hOp(multiplication, 6),
      Atelier.yOp(addition, 6, 0),
      Atelier.yOp(addition, 6, 2),
    ].map(hauteur => Math.round(hauteur * 100) / 100),
    [21.3, 18, 0, 9.3],
    "hauteurs en mm"
  );
});
bloc("opération posée : la potence et les virgules", () => {
  const division = Atelier.poseOp({ operation: "÷", premier: "156", second: "12", ret: false, avecResultat: true });
  egal([division.colonnes, division.rangees, division.barre], [7, 5, 3.5], "la potence est après le dividende");
  const soustraction = Atelier.poseOp({
    operation: "−",
    premier: "12,5",
    second: "3,25",
    ret: false,
    avecResultat: true,
  });
  egal(
    soustraction.V,
    [
      { colonne: 2, rangee: 0 },
      { colonne: 2, rangee: 1 },
      { colonne: 2, rangee: 2 },
    ],
    "les virgules sont alignées"
  );
});
bloc("couleurs dans Word : six chiffres, même pour une couleur courte ou transparente", () => {
  const couleur = teinte =>
    /<w:color w:val="(\w+)"/.exec(Atelier.wordRun("lapin", { couleur: teinte }))[1].toLowerCase();
  egal(["#f00", "#f00c", "#12ab9f", "#12ab9f80"].map(couleur), ["ff0000", "ff0000", "12ab9f", "12ab9f"]);
});
bloc("taille qui découle du contenu et calage sur la grille", () => {
  const reponse = { type: "reponse", forme: "lignes", n: 3, esp: 10 };
  Atelier.taille(reponse);
  egal(reponse.h, 30, "trois lignes de 10 mm");
  const bar = { type: "barres", modele: "comparaison" };
  Atelier.taille(bar);
  egal(bar.h, 24);
  const son = { type: "sons", n: 3, caseColoriee: 5, h: 9 };
  Atelier.taille(son);
  egal([son.caseColoriee, son.w], [3, 31.5], "pas plus de cases cochées que de cases");
  const tab = { type: "tableau", lignes: 3, colonnes: 2, taille: 12, h: 4, w: 10 };
  Atelier.taille(tab);
  egal([tab.h, tab.w], [15, 16], "5 mm par rangée et 8 mm par colonne au moins");
  const hor = { type: "horloge", w: 200, numerique: "heure" };
  Atelier.taille(hor);
  egal([hor.w, hor.h], [120, 131], "une horloge carrée, 11 mm de plus pour l'heure en chiffres");
  const fraction = { type: "fraction", modele: "disque", n: 4, partsColoriees: 9, unites: 2, w: 30, h: 5 };
  Atelier.taille(fraction);
  egal([fraction.partsColoriees, fraction.h], [4, 30], "un disque est aussi haut que large");
  egal([Atelier.bornes(15, 4, 12), Atelier.bornes(1, 4, 12)], [12, 4]);
  Atelier.doc = { grille: true, format: "a5", pages: [] };
  egal([Atelier.cran(13, 4), Atelier.cranT(13)], [12, 12], "avec la grille, tout se cale sur des carreaux de 4 mm");
  egal(Atelier.socle("a5"), { x: 10, y: 9, W: 128, H: 192 }, "des carreaux de 8 mm centrés dans la page");
  Atelier.doc.grille = false;
  egal([Atelier.cran(13.4, 4), Atelier.cranT(13.6)], [13, 14], "sans la grille, au millimètre");
});

bloc(
  "sortie Word : un caractère que Word refuse, collé dans une fiche, ne rend pas le fichier impossible à ouvrir",
  () => {
    // \u000b : le retour à la ligne de Word (Maj + Entrée), invisible une fois collé ; \u0002 et \ud83d : ailleurs, rarement
    const colle = "Lis\u000bla phrase\u0002 \ud83d",
      forme = { w: 100, h: 10, x: 10, y: 10, taille: 14 },
      texte = Atelier.wordTexte({ ...forme, type: "texte", texte: colle }),
      tableau = Atelier.wordTableau({ ...forme, type: "tableau", lignes: 1, colonnes: 1, cases: [[colle]] });
    for (const xml of [texte, tableau]) {
      vrai(xml.includes(">Lis la phrase </w:t>"), "le texte reste, une espace sépare les deux mots");
      vrai(!/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/u.test(xml), "rien que Word refuse");
    }
  }
);
