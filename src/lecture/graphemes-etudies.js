/* Graphèmes étudiés : la liste, commune à toute la classe, des graphèmes (et des règles de lecture) que les élèves
   savent déjà décoder. Le syllabaire ne propose qu'eux ; d'autres outils pourront la lire plus tard.
   Couche : fonctions (lecture/). Emploie le socle (Store) et les listes du syllabaire (lecture/syllabaire-donnees.js).
   Données : lit et écrit reglages/graphemes-etudies.json (donnée « graphemes », déclarée ici, seul point d'écriture) :
     { coches: ["a", "l", "groupes"…] }.
   Accroches : aucune ; employé par tableaux/lecture-syllabaire.js.
   Pourquoi ainsi : une seule liste pour la classe (décision du 3 décembre 2026) : on ne coche pas deux fois la
     même progression ; elle vit dans le dossier de la classe, comme les métiers, et suit donc la classe d'un poste à
     l'autre. */
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { PROGRESSION_EDUSCOL } from "./syllabaire-donnees.js";

declarerDonnee("graphemes", "reglages/graphemes-etudies.json", { coches: [] });

/** La liste des graphèmes étudiés de la classe : lire, cocher, décocher, cocher jusqu'à une étape. */
const GraphemesEtudies = {
  /** Les graphèmes et règles cochés. @returns {Set<string>} */
  coches() {
    return new Set(Store.get("graphemes").coches || []);
  },
  /** Vrai si au moins un graphème est coché. @returns {boolean} */
  aDesCoches() {
    return this.coches().size > 0;
  },
  /** Coche ou décoche un graphème (ou une règle). @param {string} cle */
  basculer(cle) {
    const coches = this.coches();
    if (coches.has(cle)) coches.delete(cle);
    else coches.add(cle);
    this.ecrire(coches);
  },
  /** Coche tout ce qui vient jusqu'à cette étape de la progression du guide Éduscol, et décoche le reste.
   *  @param {number} rangEtape la place de l'étape dans PROGRESSION_EDUSCOL */
  cocherJusqua(rangEtape) {
    this.ecrire(new Set(PROGRESSION_EDUSCOL.slice(0, rangEtape + 1).flatMap(etape => etape.graphemes)));
  },
  /** Enregistre la liste dans le dossier de la classe (seul point d'écriture). @param {Set<string>} coches */
  ecrire(coches) {
    Store.set("graphemes", { coches: [...coches] });
  },
};

export { GraphemesEtudies };
