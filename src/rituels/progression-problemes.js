/* Des situations nouvelles pour le cours moyen et des aides choisies.
   Couche : fonctions (rituels/).
   Données : rien lu ni écrit en propre ; lit la progression (RitProgression.contexte) et consomme Math.random pour tirer les nombres.
   Accroches : aucune.
   Pourquoi ainsi : tirerUn est coupé en une méthode par famille de situations ; l'ordre des tirages au hasard est celui d'avant.
     Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */
import { motAccorde } from "./problemes-enonces-outils.js";
import { Probleme } from "./problemes.js";
import { RitProgression } from "./progression.js";
import { nombreALaFrancaise } from "./rituels-multi-niveaux.js";
import { alea, choix } from "./rituels.js";

/** @typedef {import("./calculs-cp-bo.js").ContexteDeCalcul} ContexteDeCalcul */
/** Un problème posé : l'énoncé, le résultat et sa réponse écrite, les calculs de la solution, l'aide et la représentation.
 *  @typedef {{texte: string, resultat: number, reponse: string, calcSol: string[], schemas: object[], aide: string,
 *    representation: string, unite: string}} ProblemePose */
/** La fonction qui assemble un problème posé : énoncé, résultat, unité, calculs, aide, représentation.
 *  @typedef {(texte: string, resultat: number, unite: string, calculs: string[], aide: string,
 *    representation: string) => ProblemePose} FonctionPoser */
/** Les membres du tirage des problèmes. @typedef {{tirer: (id: string) => ProblemeTire|undefined, tirerUn: (id: string) => ProblemeTire,
 *    multiplicatif: (id: string, contexte: ContexteDeCalcul, limite: number, poser: FonctionPoser) => ?ProblemePose,
 *    prixDecimal: (id: string, poser: FonctionPoser) => ProblemePose,
 *    fraction: (id: string, contexte: ContexteDeCalcul, limite: number, poser: FonctionPoser) => ProblemePose,
 *    proportion: (id: string, limite: number, poser: FonctionPoser) => ProblemePose,
 *    recherche: (id: string, poser: FonctionPoser) => ProblemePose,
 *    optimiser: (id: string, poser: FonctionPoser) => ProblemePose}} MembresDuTirage */
/** Un problème tiré : un problème posé (ou fabriqué par Probleme.fabriquer), son type et son objectif.
 *  @typedef {import("./problemes.js").ProblemeAffiche & {typeProbleme: string, objectif: string}} ProblemeTire */

/** Des sachets de graines, dont la classe sème une partie ; en trois étapes, elle en reçoit ensuite d'autres.
 *  @param {boolean} troisEtapes @param {number} n le nombre de sachets @param {number} k les graines d'un sachet
 *  @param {FonctionPoser} poser @returns {ProblemePose} */
function grainesSemees(troisEtapes, n, k, poser) {
  const total = n * k,
    seme = alea(1, total - 1),
    ajout = alea(1, 9),
    resultat = total - seme + (troisEtapes ? ajout : 0),
    recu = troisEtapes ? ` Puis elle reçoit ${ajout} ${motAccorde(ajout, "autres graines")}.` : "";
  return poser(
    `La classe possède ${n} sachets de ${k} graines. Elle sème ${seme} ${motAccorde(seme, "graines")}.${recu} ` +
      `Combien de graines a-t-elle à la fin ?`,
    resultat,
    "graines",
    [
      `${n} × ${k} = ${total}`,
      `${total} − ${seme} = ${total - seme}`,
      ...(troisEtapes ? [`${total - seme} + ${ajout} = ${resultat}`] : []),
    ],
    "Quelle quantité faut-il connaître avant de retirer les graines semées ?",
    `Sachets → graines disponibles → graines restantes${troisEtapes ? " → graines reçues" : ""}.`
  );
}
/** Les fractions d'une quantité, par niveau : une seule part au CM1 (« un tiers de 12 billes »), plusieurs au CM2 (« deux
 *  tiers de 12 € ») ; le programme n'en demande pas avant (BO n° 16 du 17 avril 2025). @type {Record<string, [number, number][]>} */
const FRACTIONS_D_UNE_QUANTITE = {
  CM1: [
    [1, 2],
    [1, 3],
    [1, 4],
    [1, 5],
  ],
  CM2: [
    [2, 3],
    [3, 4],
    [2, 5],
    [3, 5],
    [4, 5],
  ],
};
/** Le tirage d'un problème pour un objectif de la période : situations du cours moyen, aides, nombres respectant la limite.
 *  @type {MembresDuTirage & ThisType<MembresDuTirage>} */
const RitProblemes = {
  /** Tire un problème qui respecte les limites de la période (jusqu'à 40 essais). @param {string} id l'objectif */
  tirer(id) {
    return RitProgression.sousLimite(() => {
      let probleme;
      for (let k = 0; k < 40; k++) {
        probleme = this.tirerUn(id);
        if (!probleme || RitProgression.respecte(probleme.texte, probleme.reponse)) return probleme;
      }
      return probleme;
    });
  },
  /** Tire un problème pour l'objectif demandé, avec des nombres adaptés au niveau et à l'aide. @param {string} id */
  tirerUn(id) {
    const contexte = RitProgression.contexte(),
      complexeCP = contexte.niveau === "CP" && ["groupes", "partage", "groupement", "deuxAR"].includes(id),
      limite = contexte.aide || complexeCP ? Math.min(contexte.pbMax, 30) : contexte.pbMax;
    let probleme = null;
    /** Assemble un problème : énoncé, résultat, calculs de la solution, aide et représentation. */
    const poser = (
      /** @type {string} */ texte,
      /** @type {number} */ resultat,
      /** @type {string} */ unite,
      /** @type {string[]} */ calculs,
      /** @type {string} */ aide,
      /** @type {string} */ representation
    ) => ({
      texte: texte,
      resultat: resultat,
      reponse: `${nombreALaFrancaise(resultat)} ${motAccorde(resultat, unite)}`,
      calcSol: calculs,
      schemas: [],
      aide,
      representation,
      unite,
    });
    if (["groupes", "partage", "groupement", "mixte", "troisEtapes", "compMult", "cartesien"].includes(id))
      probleme = this.multiplicatif(id, contexte, limite, poser);
    if (id === "prixDecimal") probleme = this.prixDecimal(id, poser);
    if (id === "fraction") probleme = this.fraction(id, contexte, limite, poser);
    if (id === "proportion" || id === "proportionMixte") probleme = this.proportion(id, limite, poser);
    if (id === "recherche") probleme = this.recherche(id, poser);
    if (id === "optimiser") probleme = this.optimiser(id, poser);
    if (!probleme) {
      Probleme.fabriquer(id, limite);
      probleme = Probleme.problemeCourant;
    }
    return { .../** @type {import("./problemes.js").ProblemeAffiche} */ (probleme), typeProbleme: id, objectif: id };
  },
  /** Groupes, partage, groupement, situations mixtes et à trois étapes, comparaison multiplicative, produit cartésien.
   *  @param {string} id @param {ContexteDeCalcul} contexte @param {number} limite @param {FonctionPoser} poser */
  multiplicatif(id, contexte, limite, poser) {
    let probleme = null;
    const n = alea(2, Math.min(8, Math.max(2, Math.floor(limite / 2)))),
      k = alea(2, Math.min(12, Math.max(2, Math.floor(limite / n)))),
      total = n * k; // n ≤ limite / 2 et k ≤ limite / n : n × k ne dépasse pas la limite (dès qu'elle vaut 4 ou plus)
    if (id === "groupes")
      probleme = poser(
        `Il y a ${n} sachets de ${k} graines chacun. Combien de graines y a-t-il en tout ?`,
        total,
        "graines",
        [`${n} × ${k} = ${total}`],
        "Que représente un sachet ? Combien de sachets identiques y a-t-il ?",
        `${n} groupes de ${k} graines.`
      );
    if (id === "partage")
      probleme = poser(
        `La classe répartit équitablement ${total} graines dans ${n} pots. Combien de graines met-elle dans chaque pot ?`,
        k,
        "graines par pot",
        [`${n} × ${k} = ${total}`, `${total} ÷ ${n} = ${k}`],
        "Le nombre de pots est connu ; quelle quantité cherche-t-on ?",
        `${n} parts égales forment un tout de ${total}.`
      );
    if (id === "groupement")
      probleme = poser(
        `La classe possède ${total} graines. Elle met ${k} graines dans chaque pot. Combien de pots peut-elle remplir ?`,
        n,
        "pots",
        [`${n} × ${k} = ${total}`, `${total} ÷ ${k} = ${n}`],
        "La taille de chaque groupe est connue ; cherche-t-on des graines ou des pots ?",
        `Former des groupes de ${k} à partir de ${total}.`
      );
    if (id === "mixte" || id === "troisEtapes") probleme = grainesSemees(id === "troisEtapes", n, k, poser);
    if (id === "compMult") {
      const inverse = contexte.periode >= 3 && Math.random() < 0.5; // dès la période 3, une fois sur deux : on cherche le plus petit ruban
      probleme = inverse
        ? poser(
            `Un ruban rouge mesure ${total} cm. Il est ${n} fois aussi long que le ruban bleu. Quelle est la longueur du ruban bleu ?`,
            k,
            "cm",
            [`${total} ÷ ${n} = ${k}`, `${n} × ${k} = ${total}`],
            "Quel ruban est le plus long ? La quantité cherchée correspond-elle au tout ou à une part ?",
            `La longueur rouge contient ${n} fois la longueur bleue.`
          )
        : poser(
            `Un ruban bleu mesure ${k} cm. Le ruban rouge est ${n} fois aussi long. Quelle est la longueur du ruban rouge ?`,
            total,
            "cm",
            [`${n} × ${k} = ${total}`],
            "« Fois aussi long » exprime un rapport, pas un ajout de centimètres.",
            `La longueur rouge contient ${n} fois la longueur bleue.`
          );
    }
    if (id === "cartesien")
      probleme = poser(
        `Pour une affiche, on choisit une couleur parmi ${n} et une forme parmi ${k}. Combien de couples couleur-forme différents peut-on obtenir ?`,
        total,
        "couples",
        [`${n} × ${k} = ${total}`],
        "Pour une première couleur, combien de formes peut-on choisir ? Puis pour chaque autre couleur ?",
        `Une liste organisée ou un arbre : ${n} choix, chacun associé à ${k} formes.`
      );
    return probleme;
  },
  /** Prix en euros et centimes. @param {string} id @param {FonctionPoser} poser */
  prixDecimal(id, poser) {
    let probleme = null;
    const prixCahier = alea(125, 895),
      prixLivre = alea(105, Math.max(105, 999 - prixCahier)),
      budget = (Math.ceil((prixCahier + prixLivre) / 100) + alea(1, 4)) * 100,
      resultat = (budget - prixCahier - prixLivre) / 100;
    probleme = poser(
      `Un cahier coûte ${nombreALaFrancaise(prixCahier / 100)} € et un livre ${nombreALaFrancaise(prixLivre / 100)} €. On paie avec ${budget / 100} €. Combien d'argent reste-t-il ?`,
      resultat,
      "€",
      [
        `${nombreALaFrancaise(prixCahier / 100)} + ${nombreALaFrancaise(prixLivre / 100)} = ${nombreALaFrancaise((prixCahier + prixLivre) / 100)}`,
        `${budget / 100} − ${nombreALaFrancaise((prixCahier + prixLivre) / 100)} = ${nombreALaFrancaise(resultat)}`,
      ],
      "Quelle somme a été dépensée avant de chercher ce qui reste ?",
      "Prix du cahier + prix du livre = dépense ; budget = dépense + reste."
    );
    return probleme;
  },
  /** Une fraction d'une quantité, selon le niveau. @param {string} id @param {ContexteDeCalcul} contexte @param {number} limite @param {FonctionPoser} poser */
  fraction(id, contexte, limite, poser) {
    let probleme = null;
    const [numerateur, denominateur] = choix(FRACTIONS_D_UNE_QUANTITE[contexte.niveau] || FRACTIONS_D_UNE_QUANTITE.CM1),
      k = alea(2, Math.max(2, Math.min(12, Math.floor(limite / denominateur)))),
      total = k * denominateur,
      resultat = k * numerateur;
    probleme = poser(
      `Une boîte contient ${total} crayons. On distribue ${numerateur}/${denominateur} de son contenu. Combien de crayons distribue-t-on ?`,
      resultat,
      "crayons",
      [`${total} ÷ ${denominateur} = ${k}`, ...(numerateur > 1 ? [`${k} × ${numerateur} = ${resultat}`] : [])],
      `Que signifie partager la boîte en ${denominateur} parts égales ? Combien de ces parts sont distribuées ?`,
      `${denominateur} parts égales, dont ${numerateur} distribuée${numerateur > 1 ? "s" : ""}.`
    );
    return probleme;
  },
  /** Proportionnalité (simple ou mixte). @param {string} id @param {number} limite @param {FonctionPoser} poser */
  proportion(id, limite, poser) {
    let probleme = null;
    const quantite = alea(2, 5),
      prix = alea(2, 8),
      quantiteDemandee = id === "proportion" ? quantite * alea(2, 4) : quantite * 2 + 1,
      total = quantite * prix,
      resultat = quantiteDemandee * prix;
    probleme = poser(
      `${quantite} mètres de ruban coûtent ${total} €. Le prix par mètre reste constant. Combien coûtent ${quantiteDemandee} mètres ?`,
      resultat,
      "€",
      id === "proportion"
        ? [
            `${quantiteDemandee} m = ${quantiteDemandee / quantite} × ${quantite} m`,
            `${quantiteDemandee / quantite} × ${total} € = ${resultat} €`,
          ]
        : [
            `${quantite} m coûtent ${total} €, donc 1 m coûte ${prix} €`,
            `${quantite * 2} m coûtent ${total * 2} €`,
            `${quantite * 2} m + 1 m coûtent ${total * 2} € + ${prix} € = ${resultat} €`,
          ],
      "Quelles quantités peut-on doubler, additionner ou partager tout en conservant le même prix par mètre ?",
      "Raisonner sur les longueurs et les prix, en conservant leurs unités."
    );
    return probleme;
  },
  /** Recherche d'un nombre ou d'une valeur. @param {string} id @param {FonctionPoser} poser */
  recherche(id, poser) {
    let probleme = null;
    const total = choix([12, 18, 24, 30]),
      div = [];
    for (let diviseur = 1; diviseur * diviseur <= total; diviseur++)
      if (total % diviseur === 0) div.push([diviseur, total / diviseur]);
    probleme = poser(
      `Avec ${total} carrés identiques, forme tous les rectangles possibles, bord à bord, sans trou. Deux rectangles tournés comptent comme identiques. Combien de rectangles différents trouve-t-on ?`,
      div.length,
      "rectangles",
      div.map(([lignes, colonnes]) => `${lignes} × ${colonnes} = ${total}`),
      "Comment organiser les essais pour ne pas oublier un rectangle et ne pas compter les rotations deux fois ?",
      `Essayer les nombres de lignes dans l'ordre, puis rechercher le nombre de colonnes.`
    );
    return probleme;
  },
  /** Optimisation (le moins cher, le plus de…). @param {string} id @param {FonctionPoser} poser */
  optimiser(id, poser) {
    let probleme = null;
    const capacite = choix([4, 6, 8]),
      total = alea(3, 8) * capacite + alea(1, capacite - 1),
      prix = alea(2, 7),
      nombreBoites = Math.ceil(total / capacite),
      resultat = nombreBoites * prix,
      reste = total % capacite;
    probleme = poser(
      `Il faut ranger ${total} objets dans des boîtes pouvant contenir ${capacite} objets chacune. Une boîte coûte ${prix} €. Quelle est la dépense minimale pour acheter assez de boîtes ?`,
      resultat,
      "€",
      [
        `${Math.floor(total / capacite)} boîtes ne suffisent pas : ${reste} ${reste > 1 ? "objets restent" : "objet reste"}`,
        `${nombreBoites} boîtes sont nécessaires`,
        `${nombreBoites} × ${prix} € = ${resultat} €`,
      ],
      "Peut-on acheter une partie de boîte ? Que faire des objets restants ?",
      "Chercher le nombre de boîtes suffisant, puis calculer leur prix."
    );
    return probleme;
  },
};

export { RitProblemes };
