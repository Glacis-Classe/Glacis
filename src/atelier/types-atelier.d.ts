/* Atelier, les éléments d'une fiche : une forme par sorte d'élément (texte, tableau, horloge…), avec ses seuls réglages.
   Un élément porte sa sorte dans « type » : après « if (e.type === "tableau") », TypeScript sait qu'il a des lignes et des
   cases, et refuse d'y lire l'heure d'une horloge. Pour ajouter une sorte : ses réglages ici, sa ligne dans Atelier.TYPES
   (atelier-geometrie.js), son dessin (atelier-dessins-*.js) et ses champs (atelier-reglages-champs-*.js) ; TypeScript
   signale ce qui manque.
   Les réglages notés « ? » manquent vraiment parfois ; les autres sont posés à la création de l'élément. */

/** La forme des mots d'un élément qui en contient (tableau, étiquettes…) : posée par le ruban, elle vaut pour tous ses mots. */
interface FormeDesMotsDeLElement {
  couleur?: string;
  police?: string;
  gras?: boolean;
  italique?: boolean;
  souligne?: boolean;
}

/** Un texte ou une consigne ; « numero » : 0 sans numéro. */
interface ReglagesDeTexte {
  texte: string;
  morceaux?: import("./texte-riche.js").MorceauDeTexte[];
  police?: string;
  couleur: string;
  alignement?: string;
  taille: number;
  interligne: number;
  gras: boolean;
  italique: boolean;
  souligne: boolean;
  numero: number;
}

/** Une ligne d'écriture d'un lignage Seyès : son texte et sa sorte (plein, clair, pointillé ; « » : celle du lignage). */
interface LigneDEcriture {
  texte: string;
  style: string;
}

/** Les réglages propres à chaque sorte d'élément, sous son nom dans « type ». */
interface ReglagesParSorte {
  texte: ReglagesDeTexte;
  consigne: ReglagesDeTexte;
  seyes: { pas: number; style: string; vert: boolean; lignes: LigneDEcriture[] };
  droite: FormeDesMotsDeLElement & { de: number; jusqua: number; pas: number; etiq: number; vides: string };
  tabnombres: FormeDesMotsDeLElement & { de: number; lignes: number; vides: string };
  numeration: FormeDesMotsDeLElement & { rangs: string; lignes: number; couleurs: boolean };
  balance: FormeDesMotsDeLElement & { gauche: string; droite: string; etat: string };
  /** « n » : le nombre de côtés d'un polygone régulier */
  figure: {
    forme: string;
    cotes: boolean;
    n?: number;
    points?: string;
    centre?: boolean;
    angles?: boolean;
    axe?: string;
  };
  quadrillage: { pas: number; style?: string; axe?: string };
  image: { src: string; ratio: number; prop: boolean; enNoirEtBlanc: boolean };
  /** « fonds » et « als » : la couleur et l'alignement de certaines cases, sous « rangée,colonne » */
  tableau: FormeDesMotsDeLElement & {
    lignes: number;
    colonnes: number;
    entete: boolean;
    titres1: boolean;
    largeurPremiereColonne: number;
    taille: number;
    aligne: string;
    cases: (string[] | null)[];
    fonds?: Record<string, string>;
    als?: Record<string, string>;
  };
  operation: {
    operation: string;
    premier: string;
    second: string;
    tailleCase: number;
    ret: boolean;
    grille: boolean;
    avecResultat: boolean;
    colonnes: number;
    fonds?: Record<string, string>;
  };
  reponse: FormeDesMotsDeLElement & {
    forme: string;
    label: string;
    n: number;
    esp: number;
    style: string;
    nbc: number;
  };
  barres: FormeDesMotsDeLElement & {
    modele: string;
    parts: string;
    total: string;
    haut: string;
    bas: string;
    ecart: string;
    nbp: number;
    part: string;
  };
  materiel: { modele: string; centaines: number; dizaines: number; unites: number; n: number; cote: number };
  horloge: { heure: string; aiguilles: boolean; chiffres: boolean; minutes: boolean; numerique: string };
  monnaie: { valeurs: string; billets: number };
  fraction: { modele: string; n: number; partsColoriees: number; unites: number; vides: string };
  dessin: FormeDesMotsDeLElement & {
    nom: string;
    enNoirEtBlanc: boolean;
    mot: string;
    cadre: boolean;
    taille: number;
  };
  relier: FormeDesMotsDeLElement & {
    gauche: string;
    droite: string;
    dessinsAGauche: boolean;
    dessinsADroite: boolean;
    taille: number;
    pas: number;
  };
  etiquettes: FormeDesMotsDeLElement & { mots: string; style: string; taille: number };
  frise: FormeDesMotsDeLElement & {
    modele: string;
    cases: string;
    vides: string;
    bornes: string;
    de: number;
    jusqua: number;
    pas: number;
    etiq: number;
    evenements: string;
    taille: number;
  };
  graphique: FormeDesMotsDeLElement & {
    donnees: string;
    modele: string;
    vides: string;
    max: number;
    pas: number;
    titre: string;
    taille: number;
  };
  sons: { n: number; caseColoriee: number; forme: string };
  icone: { i: string; couleur: string };
}

/** Le nom d'une sorte d'élément : « texte », « tableau », « horloge »… */
type SorteDElement = keyof ReglagesParSorte;

/** Un élément d'une sorte connue : sa place en millimètres et ses réglages ; « attache » : la consigne que suit une icône. */
type ElementDeSorte<Sorte extends SorteDElement> = {
  [Nom in Sorte]: {
    id: string;
    type: Nom;
    x: number;
    y: number;
    w: number;
    h: number;
    attache?: string | null;
  } & ReglagesParSorte[Nom];
}[Sorte];

/** Les sortes d'éléments qui contiennent des mots, en dehors des textes (Atelier.MOTS). */
type SorteAMots =
  | "tableau"
  | "reponse"
  | "barres"
  | "balance"
  | "dessin"
  | "relier"
  | "etiquettes"
  | "frise"
  | "graphique"
  | "droite"
  | "tabnombres"
  | "numeration";

/** Un élément vu par le ruban, qui règle les formes communes à plusieurs sortes : celles que cet élément n'a pas manquent. */
type ElementAFormer = ElementAtelier &
  FormeDesMotsDeLElement & { taille?: number; interligne?: number; numero?: number };

/** Un élément qu'un toucher remplit quand il est déjà choisi (Atelier.seRemplitAuToucher). */
type ElementARemplir = ElementDeSorte<"texte" | "consigne" | "seyes" | "operation" | "tableau">;

/** Un texte ou une consigne posés sur la page (Atelier.estTexte). */
type ElementDeTexte = ElementDeSorte<"texte" | "consigne">;

/** Un élément qui contient des mots, en dehors des textes (Atelier.aMots). */
type ElementAMots = ElementDeSorte<SorteAMots>;

/** Un élément posé sur une page de fiche, de n'importe quelle sorte. */
type ElementAtelier = ElementDeSorte<SorteDElement>;

/** Ce que dit Atelier.TYPES d'une sorte d'élément : son nom, ses réglages de départ, sa largeur et sa hauteur. */
interface DescriptionDeSorte<Sorte extends SorteDElement = SorteDElement> {
  nom: string;
  base: ReglagesParSorte[Sorte];
  w: number;
  h: number;
}

/** Une fonction par sorte d'élément, qui reçoit un élément de cette sorte : les dessins, les champs, les tailles. */
type TableParSorte<Sorte extends SorteDElement, Resultat> = {
  [Nom in Sorte]: (e: ElementDeSorte<Nom>) => Resultat;
};
