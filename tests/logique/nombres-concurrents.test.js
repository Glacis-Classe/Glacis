// couvre: tableaux/nombres-concurrents.js tableaux/collection-en-mots.js tableaux/couloirs-numeration.js tableaux/styles-des-nombres.js tableaux/provenance-des-elements.js
/* Numération avec plusieurs nombres, sans écran : une collection en mots, la liste des nombres et le nombre qu'on règle
   (réglages d'un seul nombre inchangés, valeurs d'un fichier reçu bornées), séparés ou sur le même fond, le tableau qui écrit
   la somme telle qu'elle est posée, la couleur et la forme de chacun, posé ou pas encore, de quel nombre vient chaque part d'un
   paquet mêlé, le découpage des couloirs (tout tient, rien ne se recouvre, même à plus de dix). L'écran est vérifié dans le
   navigateur (numeration_nombres). */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { collectionEnMots } from "../../src/tableaux/collection-en-mots.js";
import { decouperLesCouloirs, ECART_DES_ELEMENTS, grilleDuBloc } from "../../src/tableaux/couloirs-numeration.js";
import "../../src/tableaux/manipulation-couloirs.js";
import "../../src/tableaux/manipulation-nombres.js";
import "../../src/tableaux/manipulation-paquets-casse.js";
import "../../src/tableaux/nombres-concurrents.js";
import {
  nombrePrincipal,
  provenanceDuPaquet,
  provenanceValide,
  sansLeNombre,
  valeurPourLeNombre,
} from "../../src/tableaux/provenance-des-elements.js";
import {
  couleurDuNombre,
  formesDifferentes,
  oublierLesFormesPropres,
  proposerDesFormesDifferentes,
  reglerLeStyleDuNombre,
  stylesDesNombres,
} from "../../src/tableaux/styles-des-nombres.js";
import "../../src/tableaux/tableau-numeration.js";
import { COULEURS_NUM, Tableau } from "../../src/tableaux/tableaux.js";

const tableau = (maths, numeration = { rang: "d" }) => {
  Store.memoire.prefs = { tableau: { type: "maths", maths }, numeration };
};

bloc("plusieurs nombres : une collection en mots", () => {
  const enMots = (...comptes) => collectionEnMots(comptes.map(([rang, combien]) => ({ rang, combien })));
  egal(enMots(["d", 7], ["u", 2]), "7 dizaines et 2 unités");
  egal(enMots(["d", 3], ["u", 12]), "3 dizaines et 12 unités", "l'échange n'est pas fait");
  egal(enMots(["c", 3], ["d", 0], ["u", 1]), "3 centaines et 1 unité", "un rang vide ne se dit pas");
  egal(enMots(["d", 0], ["u", 0]), "");
  egal(enMots(["c", 1], ["d", 6], ["u", 12]), "1 centaine, 6 dizaines et 12 unités");
});
bloc("plusieurs nombres : un seul se lit comme avant ; les suivants, le nombre actif et l'action", () => {
  tableau({ diz: 4, unites: 7 });
  egal(Tableau.nombres(), [47]);
  egal([Tableau.plusieursNombres(), Tableau.enCouloirs(), Tableau.surFondCommun()], [false, false, false]);
  tableau({ diz: 4, unites: 7, actionDesNombres: "comparer" });
  egal(Tableau.enCouloirs(), false, "un seul nombre : rien à séparer");
  tableau({ diz: 4, unites: 7, nombresEnPlus: [25, 38], nombreActif: 1, actionDesNombres: "comparer" });
  egal([Tableau.nombres(), Tableau.nombre()], [[47, 25, 38], 25]);
  egal([Tableau.enCouloirs(), Tableau.surFondCommun()], [true, false], "séparés : un couloir chacun");
  for (const action of [undefined, "reunir", "multiplier"]) {
    tableau({ diz: 4, unites: 7, nombresEnPlus: [25], actionDesNombres: action });
    egal([Tableau.enCouloirs(), Tableau.surFondCommun()], [false, true], `${action} : tous sur le même fond`);
  }
  Store.memoire.prefs = {};
});
bloc("plusieurs nombres : enregistrer les borne, et revenir à un seul rend les réglages d'avant", () => {
  tableau({ diz: 4, unites: 7, nombresEnPlus: [25], actionDesNombres: "comparer", nombreActif: 1 });
  const reglages = () => Store.memoire.prefs.tableau.maths;
  Tableau.enregistrerLesNombres([500, 500]);
  egal([Tableau.nombre(), reglages().nombresEnPlus], [109, [109]], "bornés au plus grand nombre du CP");
  Tableau.enregistrerLesNombres([12]);
  const restes = Object.keys(reglages()).filter(cle => /nombre/i.test(cle));
  egal([Tableau.nombres(), restes], [[12], []], "un seul nombre : aucun réglage de plus");
  Store.memoire.prefs = {};
});
bloc("plusieurs nombres : la somme s'écrit telle qu'elle est posée, tant que l'échange n'est pas fait", () => {
  const poser = (nombre, dizaines, unites) => [
    ...Array.from({ length: dizaines }, () => ({ rang: "d", nombre })),
    ...Array.from({ length: unites }, () => ({ rang: "u", nombre })),
  ];
  // ce que le tableau écrit au troisième nombre (dizaines, unités), et s'il attend encore l'échange
  const ecrits = (items, nombres = [0, 42]) => {
    tableau({ nombresEnPlus: nombres, manip: { items } });
    const chiffres = Tableau.chiffresEcrits(2);
    return [chiffres.d, chiffres.u, Tableau.echangeAFaire(2)];
  };
  egal(ecrits(poser(2, 3, 12)), [3, 12, true], "3 | 12");
  egal(ecrits(poser(2, 4, 2)), [4, 2, false], "4 | 2");
  egal(
    ecrits(poser(2, 3, 11)),
    [4, 2, false],
    "il manque un élément : le nombre s'écrit, jamais une collection fausse"
  );
  tableau({ diz: 4, unites: 2, nombresEnPlus: [5], manip: { items: poser(0, 3, 12) } });
  egal([Tableau.chiffresEcrits(0).u, Tableau.echangeAFaire(0)], [12, true], "un autre nombre aussi");
  tableau({ diz: 4, unites: 2, manip: { items: poser(0, 3, 12) } });
  egal([Tableau.chiffresEcrits(0).u, Tableau.echangeAFaire(0)], [2, false], "un seul nombre : comme toujours");
  tableau(
    { nombresEnPlus: [0, 1013], manip: { items: [{ rang: "m", nombre: 2 }, ...poser(2, 0, 13)] } },
    { rang: "c" }
  );
  const { c: centaines, u: unites } = Tableau.chiffresEcrits(2);
  egal([centaines, unites], [10, 13], "un millier formé au CE1 : dix centaines, et l'échange des unités attend");
  Store.memoire.prefs = {};
});
bloc("plusieurs nombres : des réglages faux (fichier reçu) sont bornés, jamais montrés tels quels", () => {
  tableau({ diz: 1, nombresEnPlus: [1e9, -4, 12], nombreActif: 7 });
  egal(Tableau.nombres(), [10, 109, 0], "trois nombres au plus, entre zéro et le plus grand du niveau");
  egal(Tableau.nombreActif(), 2, "le nombre actif existe toujours");
  tableau({ diz: 1, nombresEnPlus: ["abc", null], nombreActif: "x" });
  egal([Tableau.nombres(), Tableau.nombreActif()], [[10, 0, 0], 0]);
  tableau({ diz: 1, nombresEnPlus: "12", stylesDesNombres: "rouge" });
  egal([Tableau.nombres(), stylesDesNombres().length], [[10], 1]);
  tableau({ diz: 1, nombresEnPlus: [5], stylesDesNombres: [{ couleur: "url(x)" }, { couleur: "#123456" }] });
  vrai(/^#[0-9a-f]{6}$/i.test(couleurDuNombre(0)), "une couleur illisible : celle proposée d'office");
  egal(couleurDuNombre(1), "#123456");
  Store.memoire.prefs = {};
});
bloc(
  "plusieurs nombres : une couleur chacun, jamais celle d'une colonne ; la représentation commune ou différente",
  () => {
    for (const couleursNum of Object.keys(COULEURS_NUM))
      for (const rang of ["d", "c", "m"]) {
        Store.memoire.prefs = {
          tableau: { type: "maths", couleursNum, maths: { diz: 1, nombresEnPlus: [2, 3] } },
          numeration: { rang },
        };
        const couleurs = [0, 1, 2].map(couleurDuNombre),
          colonnes = ["u", "d", "c", "m"].slice(0, ["u", "d", "c", "m"].indexOf(rang) + 1);
        egal(new Set(couleurs).size, 3, `${couleursNum}, ${rang} : trois couleurs différentes`);
        vrai(
          colonnes.every(colonne => !couleurs.includes(COULEURS_NUM[couleursNum][colonne])),
          `${couleursNum}, ${rang} : aucune n'est celle d'une colonne`
        );
      }
    const representations = maths => {
      tableau({ diz: 1, nombresEnPlus: [2, 3], ...maths });
      return stylesDesNombres().map(style => style.repr);
    };
    egal(representations({}), ["boite", "boite", "boite"]);
    egal(new Set(representations({ representationsDifferentes: true })).size, 3, "une représentation chacun");
    egal(
      representations({ stylesDesNombres: [{}, { repr: "monnaie" }] }),
      ["boite", "monnaie", "boite"],
      "un seul choisi"
    );
    const buchettesAuDernier = [{}, {}, { repr: "buchettes" }];
    egal(
      new Set(representations({ representationsDifferentes: true, stylesDesNombres: buchettesAuDernier })).size,
      3,
      "une forme proposée n'est jamais celle qu'un autre nombre a choisie"
    );
    Store.memoire.prefs = {};
  }
);
bloc("formes et couleurs : un nombre peut avoir la sienne avant d'être posé ; tous la reprennent d'un coup", () => {
  tableau({ diz: 4, unites: 7 });
  egal([formesDifferentes(), stylesDesNombres()[0].repr], [false, "boite"], "au départ, la même pour tous");
  reglerLeStyleDuNombre(1, { repr: "monnaie", couleur: "#123456" });
  egal([formesDifferentes(), stylesDesNombres()[0].repr], [true, "boite"], "le 2e, à venir, a la sienne");
  Tableau.enregistrerLesNombres([47, 25]);
  egal(
    stylesDesNombres().map(style => style.repr),
    ["boite", "monnaie"],
    "il l'a dès qu'il est posé"
  );
  oublierLesFormesPropres();
  egal(
    stylesDesNombres().map(style => style.repr),
    ["boite", "boite"],
    "la même forme pour tous"
  );
  egal([formesDifferentes(), couleurDuNombre(1)], [false, "#123456"], "sa couleur reste");
  proposerDesFormesDifferentes();
  egal(new Set(stylesDesNombres().map(style => style.repr)).size, 2, "une forme différente chacun");
  Tableau.enregistrerLesNombres([47]);
  reglerLeStyleDuNombre(0, { repr: "barre" });
  const { repr, couleursDesRangs } = stylesDesNombres()[0];
  egal([repr, couleursDesRangs], ["barre", undefined], "seul : sa forme, et les couleurs de toujours");
  Store.memoire.prefs = {};
});
bloc("plusieurs nombres : une dizaine de deux nombres garde à qui est chaque unité", () => {
  const melee = provenanceDuPaquet([0, 0, 0, 0, 0, 0, 0, 1, 1, 1]);
  egal(provenanceDuPaquet(Array(10).fill(1)), 1, "dix unités d'un même nombre : une dizaine à lui");
  egal(
    [0, 1, 2].map(place => valeurPourLeNombre(melee, place, 10)),
    [7, 3, 0]
  );
  egal(nombrePrincipal(melee), 0);
  const centaine = provenanceDuPaquet([melee, ...Array(9).fill(1)]);
  egal(
    [0, 1].map(place => valeurPourLeNombre(centaine, place, 100)),
    [7, 93],
    "une centaine faite d'une dizaine mêlée"
  );
  egal(nombrePrincipal(centaine), 1);
  egal(
    provenanceValide([2, 0, 1], 2),
    [0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    "fichier reçu : dix places, un nombre qui existe"
  );
  egal([0, 1, 2].map(place => sansLeNombre(place, 0)).slice(1), [0, 1], "le 1er retiré, les suivants remontent");
  egal(sansLeNombre([1, 2, [1, 1]], 0), [0, 1, [0, 0]], "… dans un paquet aussi");
  egal([provenanceValide("x", 3), provenanceValide(5, 3), provenanceValide(null, 3)], [0, 0, 0]);
});
bloc("plusieurs nombres : le découpage des couloirs, où tout tient sans se recouvrir", () => {
  const rang = (nom, w, h, combien = 10) => ({ rang: nom, w, h, combien }),
    boites = [rang("d", 5.1, 2.1), rang("u", 1, 1)],
    barres = [rang("d", 10.3, 1.3), rang("u", 1.3, 1.3)],
    cadre = { x: 16, y: 0, w: 830, h: 170 };
  for (const couloirs of [[boites, boites], [boites, barres], [boites, barres, boites], [barres]]) {
    const decoupage = decouperLesCouloirs(couloirs, couloirs, cadre, 1);
    egal(decoupage.couloirs.length, couloirs.length);
    couloirs.forEach((rangs, place) => {
      const { blocs, marge } = decoupage.couloirs[place];
      let finDuPrecedent = 0;
      for (const { rang: nom, w, h, combien } of rangs) {
        const bloc = blocs[nom],
          lignes = Math.ceil(combien / bloc.parLigne);
        vrai(bloc.depart >= finDuPrecedent, `${nom} : après le rang d'avant`);
        finDuPrecedent = bloc.depart + Math.min(bloc.parLigne, combien) * (w + ECART_DES_ELEMENTS) - ECART_DES_ELEMENTS;
        vrai(
          (marge + lignes * (h + ECART_DES_ELEMENTS) - ECART_DES_ELEMENTS) * decoupage.cote <= cadre.h + 0.01,
          `${nom} : tient en hauteur`
        );
      }
      vrai(finDuPrecedent * decoupage.cote <= cadre.w + 0.01, "tient en largeur");
      egal(blocs.u.depart, decoupage.couloirs[0].blocs.u.depart, "les unités sous les unités");
      vrai([5, 10].includes(blocs.u.parLigne), "les unités par cinq ou par dix");
    });
  }
  const [ordinaire, agrandi] = [1, 3].map(zoom =>
    decouperLesCouloirs([boites], [[rang("d", 5.1, 2.1, 3), rang("u", 1, 1, 4)]], cadre, zoom)
  );
  vrai(agrandi.cote > ordinaire.cote * 1.3, "au zoom, les éléments posés prennent la place libre");
});
bloc("plusieurs nombres : dix-sept dizaines prennent des lignes plus longues, jamais l'une sur l'autre", () => {
  const rangs = dizaines => [
      { rang: "d", w: 5.1, h: 2.1, combien: dizaines },
      { rang: "u", w: 1, h: 1, combien: 10 },
    ],
    cadre = { x: 0, y: 0, w: 830, h: 120 },
    decoupage = decouperLesCouloirs([rangs(10), rangs(10)], [rangs(1), rangs(17)], cadre, 1),
    { blocs, marge } = decoupage.couloirs[1];
  vrai(grilleDuBloc(blocs.d, 17, marge, cadre.h / decoupage.cote).pas >= blocs.d.h, "les lignes ne se recouvrent pas");
  egal(blocs.u.depart, decoupage.couloirs[0].blocs.u.depart, "les unités restent sous les unités");
});
bloc("plusieurs nombres : plus de dix éléments d'un rang tiennent dans leur couloir, sans changer de taille", () => {
  const unites = { parLigne: 5, w: 1, h: 1, depart: 0, largeur: 30 },
    hauteurDe = ({ parLigne, haut, pas }, combien) => haut + (Math.ceil(combien / parLigne) - 1) * pas + unites.h;
  egal(grilleDuBloc(unites, 10, 0.5, 4).parLigne, 5, "dix unités : par cinq");
  for (const combien of [12, 18, 27, 60]) {
    const grille = grilleDuBloc(unites, combien, 0.5, 4);
    vrai(hauteurDe(grille, combien) <= 4.001, `${combien} unités tiennent en hauteur`);
    vrai(grille.parLigne % 5 === 0, `${combien} unités : des lignes qui se comptent par cinq`);
  }
  vrai(grilleDuBloc(unites, 12, 0.5, 4).pas >= unites.h, "douze unités ne se recouvrent pas");
});
