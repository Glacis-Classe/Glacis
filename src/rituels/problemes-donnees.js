/* Problèmes, données : les catégories, les types d'énoncés, les objets et les scènes qui servent à fabriquer un problème.
   Couche : données (rituels/). N'emploie aucun module ; employé par problemes.js et problemes-enonces.js.
   Données : rien de modifiable : des listes de mots et d'émojis écrites une fois pour toutes.
   Accroches : aucune.
   Pourquoi ainsi : sorties de problemes.js pour que le fichier des problèmes ne mêle plus listes et calcul ; les noms
     commencent par PB_ parce que tous les modules partagent une seule portée une fois la page construite. */
/** Les catégories de problèmes proposées dans les réglages : un nom et les types d'énoncés de chacune.
 *  @type {Record<string, {nom: string, types: string[]}>} */
const PB_CATS = {
  pt: { nom: "Parties et tout", types: ["tout", "partie"] },
  transfo: { nom: "Ajout et retrait", types: ["ajout", "retrait", "ajoutQ", "retraitQ", "debut"] },
  comp: { nom: "Comparaison", types: ["compEcart", "compPlus", "compMoins", "piege"] },
  mult: { nom: "Groupes et partages", types: ["groupes", "partage", "groupement"] },
  deux: { nom: "Deux étapes", types: ["deuxAR", "deuxTout", "trois"] },
  prix: { nom: "Monnaie", types: ["prixReste", "prixTotal"] },
};
/** Le nom de chaque type d'énoncé (liste des objectifs, étiquette du schéma). @type {Record<string, string>} */
const PB_NOMS_TYPES = {
  tout: "Parties-tout : chercher le tout",
  partie: "Parties-tout : chercher une partie",
  ajout: "Ajout : chercher la fin",
  retrait: "Retrait : chercher la fin",
  ajoutQ: "Ajout : chercher ce qui a été ajouté",
  retraitQ: "Retrait : chercher ce qui a été enlevé",
  debut: "Chercher le début (expert)",
  compEcart: "Comparaison : chercher l'écart",
  compPlus: "Comparaison : « de plus »",
  compMoins: "Comparaison : « de moins »",
  piege: "Comparaison : le mot « plus » cache une soustraction",
  groupes: "Groupes égaux : chercher le tout",
  partage: "Partage : chercher la part",
  groupement: "Partage : chercher le nombre de parts",
  deuxAR: "Deux étapes : ajout puis retrait",
  deuxTout: "Deux étapes : comparaison puis tout",
  trois: "Somme de trois nombres",
  prixReste: "Monnaie : ce qui reste",
  prixTotal: "Monnaie : le prix total",
};
/** Les objets des énoncés : émoji, pluriel, verbes de gain et de perte, lieux possibles. */
const PB_OBJETS = [
  {
    pluriel: "billes",
    pictogramme: "🔵",
    verbesGain: ["gagne", "gagné"],
    verbesPerte: ["perd", "perdu"],
    lieux: ["dans sa poche", "dans son sac", "dans sa boîte"],
  },
  {
    pluriel: "cartes à collectionner",
    pictogramme: "🃏",
    verbesGain: ["gagne", "gagné"],
    verbesPerte: ["perd", "perdu"],
    lieux: ["dans son classeur", "dans sa boîte", "dans son sac"],
  },
  {
    pluriel: "pommes",
    pictogramme: "🍎",
    verbesGain: ["cueille", "cueilli"],
    verbesPerte: ["mange", "mangé"],
    lieux: ["dans son panier", "sur la table", "dans son sac"],
  },
  {
    pluriel: "bonbons",
    pictogramme: "🍬",
    verbesGain: ["reçoit", "reçu"],
    verbesPerte: ["mange", "mangé"],
    lieux: ["dans sa poche", "dans son sac", "dans sa boîte"],
  },
  {
    pluriel: "crayons",
    pictogramme: "✏️",
    verbesGain: ["reçoit", "reçu"],
    verbesPerte: ["prête", "prêté"],
    lieux: ["dans sa trousse", "dans son cartable", "sur sa table"],
  },
  {
    pluriel: "images",
    pictogramme: "⭐",
    verbesGain: ["reçoit", "reçu"],
    verbesPerte: ["donne", "donné"],
    lieux: ["dans son cahier", "dans sa boîte", "dans son classeur"],
  },
  {
    pluriel: "petites voitures",
    pictogramme: "🚗",
    verbesGain: ["reçoit", "reçu"],
    verbesPerte: ["prête", "prêté"],
    lieux: ["dans sa chambre", "dans sa caisse", "sur le tapis"],
  },
  {
    pluriel: "fleurs",
    pictogramme: "🌼",
    verbesGain: ["cueille", "cueilli"],
    verbesPerte: ["donne", "donné"],
    lieux: ["dans son vase", "dans son panier", "dans sa main"],
  },
];
/** Les scènes d'achat des problèmes à deux étapes : l'objet, son prix et sa phrase. */
const PB_SCENES = [
  // transformations sans prénom
  {
    ou: "Dans le bus",
    qui: "enfants",
    plus: ["montent", "sont montés"],
    moins: ["descendent", "sont descendus"],
    pictogramme: "🧒",
    lieu: "dans le bus",
  },
  {
    ou: "Dans l'arbre",
    qui: "oiseaux",
    plus: ["arrivent", "sont arrivés"],
    moins: ["s'envolent", "se sont envolés"],
    pictogramme: "🐦",
    lieu: "dans l'arbre",
  },
  {
    ou: "Dans l'aquarium",
    qui: "poissons",
    plus: ["sont ajoutés", "ont été ajoutés"],
    moins: ["sont donnés à une autre classe", "ont été donnés"],
    pictogramme: "🐟",
    lieu: "dans l'aquarium",
  },
];
/** Les débuts de phrase qui situent une transformation dans la journée. */
const PB_MOMENTS = ["Pendant la récréation", "Le lendemain", "À la fin de la journée", "Ce matin", "Après le goûter"];

export { PB_CATS, PB_NOMS_TYPES, PB_OBJETS, PB_SCENES, PB_MOMENTS };
