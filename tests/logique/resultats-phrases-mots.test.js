// couvre: resultats/propositions-themes.js resultats/propositions-themes-cp-francais.js resultats/propositions-themes-cp-maths.js
// couvre: resultats/propositions-themes-ce.js resultats/propositions-themes-cm.js resultats/propositions-themes-autres.js
// couvre: resultats/propositions-themes-maternelle.js
/* Chaque phrase d'un thème relue avec les attendus qui la déclenchent. Quand une phrase dit « dictée », « fraction » ou « plan », le
   programme doit en parler lui aussi, dans CHACUN des attendus qui peuvent la faire paraitre : c'est ce qui trahit un lien posé
   sur le mauvais attendu. La table des mots est écrite ici à la main, sans rien reprendre du code. */
import { bloc, egal } from "./verifications.mjs";
import { CODES, TOUS_LES_THEMES } from "./phrases-lues.mjs";
import { PROG_TOUT } from "../../src/resultats/programmes-niveaux.js";

const ATTENDUS = new Map(PROG_TOUT.map(attendu => [attendu.id, attendu]));
/** Un mot d'une phrase, et ce que l'attendu (ou son domaine) doit dire pour que la phrase ait le droit de l'employer. */
const MOTS = [
  // français
  [/syllabe/i, /syllabe|déchiffr|encoder|lire des textes déchiffrables/i],
  [/lettres? muettes?/i, /muettes?|copier/i],
  [/accents\b/i, /accent/i],
  [/\bdictée?s?\b/i, /dictée?s?|encoder|orthographier/i],
  [/\bcopi[eé]/i, /copi/i],
  [/ponctuation|aux points/i, /ponctuation/i],
  [/avec le ton|expressive/i, /expressi/i],
  [/laiss(e|ent) deviner|n'est pas écrit/i, /implicite|inférence/i],
  [/justifie sa réponse|permet de répondre/i, /justifier/i],
  [/les majuscules/i, /majuscule/i],
  [/« être »|conjug|temps (simples|composés|étudiés)/i, /conjugu/i],
  [/les accords?\b|un accord/i, /accord/i],
  [/du pluriel/i, /pluriel|accord/i],
  [/singulier/i, /pluriel|nombre/i],
  [/féminin/i, /féminin|genre|accord/i],
  [
    /mots étudiés.*réutilis|(comprend et|\}) emploie (d|l)es mots/i,
    /réemploy|réutilis|réinvesti|utiliser|employer|mobiliser/i,
  ],
  [/bien classés/i, /class|famille|champ|catégor|terme/i],
  [/\bsujet\b/i, /sujet/i],
  [/compléments/i, /complément|circonstanciel/i],
  [/leur contraire/i, /antonyme/i],
  [/\bnoms?\b.*\bverbes?\b/i, /\bnoms?\b|nature|classes? (de mots|grammaticales?)/i],
  [/\brime/i, /rime/i],
  [/prononc/i, /prononc|articul/i],
  [/texte écouté/i, /entendu|message oral/i],
  [
    /\bracont(e|er|és)\b/i,
    /raconter|rapporter|œuvres|dire ce qu|se faire comprendre|décrire une action|signes|essais d'écriture/i,
  ],
  [/la relire|les relire|relecture|puis l'améliore/i, /relect|relire|révision|améliorer|retravailler|copier/i],
  [/personnages?\b/i, /personnage|œuvres|émotions|figures|histoire/i],
  [/à d'autres (histoires)?|en quoi ils se ressemblent|en commun demande/i, /relier|liens/i],
  // mathématiques
  [/dizaines/i, /dizaine|position|unités de numération/i],
  [/fraction/i, /fraction/i],
  [/nombres? à virgule/i, /décima|dixièmes|virgule/i],
  [/une multiplication|la multiplication|« 4 fois 3 »/i, /multipli|division/i],
  [/partager\b|un partage/i, /division|partage|multiplicatif/i],
  [/\b(les|une|ajouter) additions? posées?|opérations? posées?|poser une/i, /poser/i],
  [/soustraction/i, /soustra/i],
  [/\btables\b/i, /tables/i],
  [/les problèmes (à|étudiés|où)|dans un problème|résout les problèmes/i, /problème/i],
  [/le périmètre/i, /périmètre/i],
  [/l'aire\b/i, /aires?\b/i],
  [/équerre|compas/i, /équerre|compas|instruments|construire des figures|reproduire ou construire/i],
  [/le mètre|centimètre/i, /mètre/i],
  [/passage d'une unité|passer d'une unité|unités sont/i, /unités|grammes?|\bL, dL/i],
  [/mesures? (est|sont|impossible)|sont mesurées|mesure un trait/i, /mesur|estimer/i],
  [/plus (lourd|léger)/i, /masse/i],
  [/monnaie|euros|achat/i, /monnaie|euro|achat/i],
  [/l'heure|les heures|horloge/i, /heure/i],
  [/durée/i, /durée/i],
  [/\bminutes\b/i, /minute|entendu|message oral/i],
  [/angle droit|\bangles sont/i, /angle/i],
  [/symétri/i, /symétri/i],
  [/solides?\b/i, /solide|cube/i],
  [/patron/i, /patron/i],
  [/graphique|un tableau|les tableaux/i, /tableau|diagramme/i],
  [/paie un achat|rend la monnaie/i, /achat|payer|rendre/i],
  [/compte une somme/i, /somme|dénombrer|monnaie|valeur/i],
  [/les signes \+/i, /symbole/i],
  [/les doubles/i, /double/i],
  [/additionne les fractions|fractions.*s'en sert pour calculer/i, /addition|somme|calcul|décompos/i],
  [
    /pour calculer de tête|calculs de tête/i,
    /ajouter|soustraire|multiplier|diviser|calcul|procédure|complément|estimer/i,
  ],
  [/(nombres|fractions) .*compar(e|é)|compare .*(nombres|fractions)/i, /compar|ranger|ordonner|encadrer|droite/i],
  [/bon moment de la journée/i, /moment/i],
  [/les bons mots : plus lourd/i, /lexique|vocabulaire/i],
  [/compte leurs côtés/i, /côté|sommet/i],
  // les autres disciplines
  [/\bplan\b/i, /plan\b|représentations de la classe/i],
  [/trajet|flèches/i, /déplacement|trajet/i],
  [/calendrier/i, /calendrier|jours|année/i],
  [/(sur|lire) une carte/i, /localiser|planisphère|carte/i],
  [/globe/i, /globe/i],
  [/leurs évènements importants/i, /évènement|figures|connaitre|citer/i],
  [/les (grandes )?périodes/i, /frise|période/i],
  [/habitants/i, /ville|résidentiels|activités|accès/i],
  [/une expérience/i, /expérience|observer|tester|constater|distinguer|conservation|évaporation/i],
  [/dans l'eau/i, /aquatique|flotter|dans l'eau/i],
  [/sans se tenir au bord/i, /se déplacer/i],
  [/en se déplaçant/i, /se déplacer|déplaçant|en mouvement/i],
  [/émotion/i, /émotion/i],
  [/devoirs/i, /devoir|règle|obligation|responsab/i],
  [/reconnait les lieux/i, /lieu|espace|ville|paysage|quartier/i],
  [/tenant son rôle/i, /rôle|partenaire|coopér|attaquant|adversaire|arbitr/i],
  [/reliés? à un besoin|à quel besoin/i, /besoin|fonction|usage/i],
  [/et en parle|les choix sont expliqués/i, /s'exprimer|décrire|justifier|formuler|donner son avis/i],
  [/\bun élu\b|\bmaire\b|le vote/i, /élu|suffrage|citoyens/i],
  [/consignes \{en\}/i, /consignes|instructions|compréhension/i],
  [/histoire \{en\}/i, /histoire|textes oraux/i],
  [/phrases apprises|toute une phrase/i, /messages|informations|consignes|instructions|compréhension/i],
];
/** De même pour la prochaine étape d'une phrase, qui peut aller plus loin que l'attendu, mais pas ailleurs. */
const MOTS_DE_LA_SUITE = [
  [/drapeau/i, /drapeau|symboles/i],
  [/les tables de/i, /tables de multiplication/i],
  [/au présent|le présent/i, /présent/i],
  [/lettres difficiles/i, /déchiffr|décodage/i],
  [/l'équerre/i, /équerre|instruments|angle|construire des figures/i],
];
/** Ce qu'une phrase affirme, puis la prochaine étape qu'elle donne (vide si elle n'en donne pas). */
const couper = phrase => {
  const [affirme, suite = ""] = phrase.split(/ (?:Prochaine étape|À travailler d'abord) : /);
  return { affirme, suite };
};
/** Toutes les façons de prendre un élément dans chaque liste. */
const combinaisons = listes =>
  listes.reduce((debuts, liste) => debuts.flatMap(debut => liste.map(element => [...debut, element])), [[]]);
/** Les ensembles d'attendus, un par notion et tous du même niveau, qui suffisent à faire paraitre une phrase. */
const declencheurs = (notions, { sur, reste = [] }) =>
  combinaisons([...sur, ...reste].map(notion => notions[notion]))
    .map(ids => ids.map(id => ATTENDUS.get(id)))
    .filter(attendus => new Set(attendus.map(({ n: niveau }) => niveau)).size === 1);

bloc("thèmes : les mots d'une phrase sont dans chaque attendu qui la déclenche", () => {
  const defauts = [],
    lus = new Set();
  for (const { notions, ...theme } of TOUS_LES_THEMES)
    for (const position of CODES)
      for (const phrase of theme[position] || []) {
        const { affirme, suite } = couper(phrase.phrase),
          mots = [...MOTS.filter(([mot]) => mot.test(affirme)), ...MOTS_DE_LA_SUITE.filter(([mot]) => mot.test(suite))];
        mots.forEach(mot => lus.add(mot));
        for (const condition of [phrase, phrase.ou].filter(Boolean))
          for (const attendus of declencheurs(notions, condition)) {
            const programme = attendus.map(({ titre, dom }) => `${titre} ${dom}`).join(" ");
            for (const [mot, preuve] of mots)
              if (!preuve.test(programme))
                defauts.push(`${attendus.map(({ id }) => id)} ne parle pas de ${mot} : ${phrase.phrase}`);
          }
      }
  egal(defauts, []);
  egal(
    [...MOTS, ...MOTS_DE_LA_SUITE].filter(mot => !lus.has(mot)).map(([mot]) => String(mot)),
    [],
    "chaque mot de la table sert"
  );
});
