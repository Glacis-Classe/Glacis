/* Données de construction : ce que build/construire.py ajoute au programme en fabriquant la page.
   Couche : socle (coeur/). N'emploie rien.
   Dans src/, ce module n'est qu'un MODÈLE VIDE : il donne la forme des données (des listes vides, des textes vides),
   pour les tests rapides et pour la lecture. Dans la page construite, il est remplacé tout entier par un module
   fabriqué avec les vraies valeurs (build/construire.py, fabriquer_construction) :
   - eleves, horsTirage, horsMetiers : la classe, lue dans config/classe.local.json (jamais dans le dépôt) ;
   - banqueCP : les illustrations de vendor/banque-cp, chacune avec son image ;
   - themesIntegres, themesTextures : les thèmes livrés avec Glacis (générateurs de themes/) et leurs textures ;
   - applisIntegrees : les applis de l'atelier (atelier-applis/), construites à la fabrication ;
   - licences : les textes des licences (LICENSE et vendor/) ;
   - modeleEdtXlsx : le modèle Excel d'emploi du temps (vendor/modeles), en base64.
   Pourquoi ainsi : avant, chaque valeur était collée dans le code d'un module à la place d'un
   repère écrit dans le code, un procédé fragile (la mise en forme pouvait le casser sans bruit). Les données arrivent
   maintenant par un module ordinaire, que les autres importent. La construction refuse un module fabriqué dont les
   clés ne sont pas exactement celles de ce modèle.
   Données : aucune lue ni écrite à l'exécution : tout est fixé à la construction.
   Accroches : aucune. */
/** Les données fixées à la construction (prénoms de la classe, licences, banques, thèmes livrés…) : un modèle vide dans src/. */
const CONSTRUCTION = {
  eleves: [],
  horsTirage: [],
  horsMetiers: [],
  banqueCP: [],
  themesIntegres: [],
  themesTextures: [],
  applisIntegrees: [],
  licences: "",
  modeleEdtXlsx: "",
};

export { CONSTRUCTION };
