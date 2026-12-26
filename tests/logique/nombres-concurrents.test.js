// couvre: tableaux/nombres-concurrents.js tableaux/comparaison-nombres.js tableaux/couloirs-numeration.js tableaux/styles-des-nombres.js tableaux/provenance-des-elements.js
/* Numération avec plusieurs nombres, sans écran : ce qu'on dit de deux ou trois nombres (signe, ordre, rang qui les
   départage, collection en mots), la liste des nombres et le nombre qu'on règle (réglages d'un seul nombre inchangés,
   valeurs d'un fichier reçu bornées), la couleur et la forme de chacun, posé ou pas encore, de quel nombre vient chaque part d'un paquet
   mêlé, le découpage des couloirs (tout tient, rien ne se recouvre, réunis ou non). L'écran est vérifié dans le navigateur (numeration_nombres). */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import {
  collectionEnMots,
  comptesParRang,
  placesDuPlusPetitAuPlusGrand,
  pourquoiCetOrdre,
  rangQuiDepartage,
  signeQuiCompare,
} from "../../src/tableaux/comparaison-nombres.js";
import { decouperLesCouloirs, ECART_DES_ELEMENTS } from "../../src/tableaux/couloirs-numeration.js";
import "../../src/tableaux/nombres-concurrents.js";
import {
  nombrePrincipal,
  provenanceDuPaquet,
  provenanceValide,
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

const RANGS_DU_CP = ["u", "d"],
  RANGS_DU_CE1 = ["u", "d", "c"];
const tableau = (maths, numeration = { rang: "d" }) => {
  Store.memoire.prefs = { tableau: { type: "maths", maths }, numeration };
};

bloc("plusieurs nombres : le signe, l'ordre, le rang qui départage et la phrase qui l'explique", () => {
  egal([signeQuiCompare(47, 25), signeQuiCompare(25, 47), signeQuiCompare(30, 30)], [">", "<", "="]);
  egal(placesDuPlusPetitAuPlusGrand([47, 25, 38]), [1, 2, 0]);
  egal(placesDuPlusPetitAuPlusGrand([30, 12, 30]), [1, 0, 2], "à égalité : dans l'ordre où ils sont posés");
  egal(rangQuiDepartage([47, 25], RANGS_DU_CP), "d");
  egal(rangQuiDepartage([47, 45], RANGS_DU_CP), "u");
  egal(rangQuiDepartage([47, 47], RANGS_DU_CP), null);
  egal(rangQuiDepartage([347, 385, 312], RANGS_DU_CE1), "d");
  egal(pourquoiCetOrdre(47, 25, RANGS_DU_CP), "4 dizaines, c'est plus que 2 dizaines.");
  egal(
    pourquoiCetOrdre(45, 47, RANGS_DU_CP),
    "Autant de dizaines : on regarde les unités. 5 unités, c'est moins que 7 unités."
  );
  egal(
    pourquoiCetOrdre(1, 0, RANGS_DU_CP),
    "1 unité, c'est plus que 0 unité.",
    "aucune dizaine : on ne parle que des unités"
  );
  egal(
    pourquoiCetOrdre(341, 348, RANGS_DU_CE1),
    "Autant de centaines et de dizaines : on regarde les unités. 1 unité, c'est moins que 8 unités."
  );
  egal(pourquoiCetOrdre(30, 30, RANGS_DU_CP), "Autant à chaque rang : les deux nombres sont égaux.");
});
bloc("plusieurs nombres : une collection en mots, une somme rang par rang", () => {
  egal(collectionEnMots(comptesParRang(72, RANGS_DU_CP)), "7 dizaines et 2 unités");
  egal(
    collectionEnMots(comptesParRang(132, RANGS_DU_CP)),
    "13 dizaines et 2 unités",
    "le rang le plus haut prend tout"
  );
  egal(collectionEnMots(comptesParRang(301, RANGS_DU_CE1)), "3 centaines et 1 unité", "un rang vide ne se dit pas");
  egal(collectionEnMots(comptesParRang(0, RANGS_DU_CP)), "");
  egal(
    collectionEnMots([
      { rang: "c", combien: 1 },
      { rang: "d", combien: 6 },
      { rang: "u", combien: 12 },
    ]),
    "1 centaine, 6 dizaines et 12 unités"
  );
});
bloc("plusieurs nombres : un seul se lit comme avant ; les suivants, le nombre actif et l'action", () => {
  tableau({ diz: 4, unites: 7 });
  egal(Tableau.nombres(), [47]);
  egal([Tableau.plusieursNombres(), Tableau.enCouloirs(), Tableau.actionDesNombres()], [false, false, ""]);
  tableau({ diz: 4, unites: 7, actionDesNombres: "comparer", reponseMontree: true });
  egal([Tableau.actionDesNombres(), Tableau.reponseMontree()], ["", false], "un seul nombre : rien à comparer");
  tableau({ diz: 4, unites: 7, nombresEnPlus: [25, 38], nombreActif: 1, actionDesNombres: "comparer" });
  egal(Tableau.nombres(), [47, 25, 38]);
  egal([Tableau.nombre(), Tableau.sommeDesNombres()], [25, 110]);
  egal([Tableau.enCouloirs(), Tableau.surFondCommun()], [true, false], "comparer : un couloir chacun");
  tableau({ diz: 4, unites: 7, nombresEnPlus: [25] });
  egal([Tableau.enCouloirs(), Tableau.surFondCommun()], [false, true], "d'office, tous sur le même fond");
  tableau({ diz: 4, unites: 7, nombresEnPlus: [25], actionDesNombres: "reunir" });
  egal([Tableau.surFondCommun(), Tableau.nombresReunis()], [true, true], "réunis, toujours sur le même fond");
  egal(Tableau.additionMontree(), false, "réunis ou non, l'addition n'est écrite que si on la demande");
  tableau({ diz: 4, unites: 7, nombresEnPlus: [25], additionMontree: true });
  egal(Tableau.additionMontree(), true);
  tableau({ diz: 4, unites: 7, nombresEnPlus: [25], additionMontree: true, actionDesNombres: "comparer" });
  egal(Tableau.additionMontree(), false, "on compare, ou on additionne");
  tableau({ diz: 4, unites: 7, nombresEnPlus: [25], actionDesNombres: "multiplier" });
  egal(Tableau.actionDesNombres(), "", "une action inconnue (fichier reçu) n'en est pas une");
  Store.memoire.prefs = {};
});
bloc("plusieurs nombres : enregistrer en laisse la trace juste, et revenir à un seul rend les réglages d'avant", () => {
  tableau({ diz: 4, unites: 7, nombresEnPlus: [25], additionMontree: true, reponseMontree: true });
  const reglages = () => Store.memoire.prefs.tableau.maths;
  Tableau.enregistrerLesNombres([47, 25]);
  egal(reglages().reponseMontree, true, "nombres inchangés : la réponse reste montrée");
  Tableau.enregistrerLesNombres([47, 26]);
  egal([reglages().reponseMontree, reglages().nombresEnPlus], [undefined, [26]], "un nombre change : elle se cache");
  Tableau.enregistrerLesNombres([500, 500]);
  egal([Tableau.nombre(), reglages().nombresEnPlus], [109, [109]], "bornés au plus grand nombre du CP");
  Tableau.enregistrerLesNombres([12]);
  const restes = Object.keys(reglages()).filter(cle => /nombre|reponse|addition/i.test(cle));
  egal([Tableau.nombres(), restes], [[12], []], "un seul nombre : aucun réglage de plus");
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
    const monnaieAuDeuxieme = [{}, { repr: "monnaie" }];
    egal(representations({ stylesDesNombres: monnaieAuDeuxieme }), ["boite", "monnaie", "boite"], "un seul choisi");
    egal(
      representations({ stylesDesNombres: monnaieAuDeuxieme, actionDesNombres: "reunir" }),
      ["boite", "monnaie", "boite"],
      "réunis, chacun garde la sienne"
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
  egal([provenanceValide("x", 3), provenanceValide(5, 3), provenanceValide(null, 3)], [0, 0, 0]);
});
/** Une fois les nombres réunis, les lignes de chacun, l'une sous l'autre, tiennent dans la hauteur des couloirs ajoutés. */
function lesReunisTiennent({ cote, couloirs }, rangs, cadre) {
  for (const [i, { rang: nom }] of rangs[0].entries()) {
    const hauteur = couloirs.reduce((somme, { blocs }, place) => {
      const { h, combien } = rangs[place][i];
      return somme + Math.ceil(combien / blocs[nom].parLigne) * (h + ECART_DES_ELEMENTS);
    }, -ECART_DES_ELEMENTS);
    vrai(hauteur * cote <= cadre.h * couloirs.length + 0.01, `${nom} : réunis, ils tiennent en hauteur`);
  }
}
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
    lesReunisTiennent(decoupage, couloirs, cadre);
  }
  const [ordinaire, agrandi] = [1, 3].map(zoom =>
    decouperLesCouloirs([boites], [[rang("d", 5.1, 2.1, 3), rang("u", 1, 1, 4)]], cadre, zoom)
  );
  vrai(agrandi.cote > ordinaire.cote * 1.3, "au zoom, les éléments posés prennent la place libre");
});
