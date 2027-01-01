/* Types communs : les formes que tous les dossiers de src/ emploient, pour le vérificateur des types (jsconfig.json).
   Rien ici n'est fabriqué dans la page : ce fichier décrit seulement. Ces noms se lisent partout sans import ; la règle
   (lequel prendre, quand garder « * ») est dans docs/REGLES_DU_CODE.md § 7.
   · un point et un rectangle, en pixels ou en unités d'un dessin ;
   · le dossier de la classe et ses fichiers (navigateur, application de bureau, ou lecture seule) ;
   · un évènement dont on connaît la cible ;
   · les accroches (coeur/crochets.js) : ce que chacune donne à ses abonnés ;
   · une partie d'un objet écrit en plusieurs modules (declarerPartie) ;
   · les préférences d'un outil, telles qu'elles sont relues.
   Pourquoi ainsi : une forme décrite une seule fois, ici, au lieu d'un « * » ou d'une copie dans chaque module. Une
   forme propre à un module (les réglages d'un outil, une carte, une séance) reste décrite chez lui, par un @typedef. */

/** Un point : du tableau, de l'écran ou d'un dessin. */
interface PointXY {
  x: number;
  y: number;
}

/** Un rectangle : son coin en haut à gauche, sa largeur (w) et sa hauteur (h). */
interface Rectangle extends PointXY {
  w: number;
  h: number;
}

/** Ce qu'on écrit dans un fichier du dossier. */
type ContenuDeFichier = string | Blob | BufferSource;

/** Un fichier du dossier de la classe : du navigateur (FileSystemFileHandle), de l'application de bureau
 *  (coeur/appli-bureau.js : FichierBureau) ou en lecture seule (coeur/format-dossier.js). */
interface FichierDeLaClasse {
  readonly kind: "file";
  readonly name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(contenu: ContenuDeFichier): Promise<void>; close(): Promise<void> }>;
}

/** Le dossier de la classe, ou un de ses sous-dossiers : du navigateur (FileSystemDirectoryHandle), de l'application de
 *  bureau (DossierBureau) ou en lecture seule. */
interface DossierDeLaClasse {
  readonly kind: "directory";
  readonly name: string;
  getDirectoryHandle(nom: string, options?: { create?: boolean }): Promise<DossierDeLaClasse>;
  getFileHandle(nom: string, options?: { create?: boolean }): Promise<FichierDeLaClasse>;
  removeEntry(nom: string, options?: { recursive?: boolean }): Promise<void>;
  entries(): AsyncIterable<[string, EntreeDeLaClasse]>;
  values(): AsyncIterable<EntreeDeLaClasse>;
  keys(): AsyncIterable<string>;
  [Symbol.asyncIterator](): AsyncIterator<[string, EntreeDeLaClasse]>;
  /** Vrai pour un dossier où rien ne s'écrit : version plus récente de Glacis, mode remplaçant (coeur/dossier-filtre.js). */
  readonly lectureSeule?: boolean;
  /** Le vrai dossier derrière la lecture seule : pour la seule page de Glacis (coeur/mises-a-jour.js). */
  readonly dossierDOrigine?: DossierDeLaClasse;
  /** En mode remplaçant, le dossier d'avant le filtre : pour les données que Store tient par clé (coeur/stockage-fichiers.js). */
  readonly dossierEntier?: DossierDeLaClasse;
}

/** Le dossier tel que l'enseignant l'a choisi, avant d'être branché : il faut parfois redemander la permission d'y écrire. */
interface DossierChoisi extends DossierDeLaClasse {
  queryPermission(options?: { mode?: "read" | "readwrite" }): Promise<string>;
  requestPermission(options?: { mode?: "read" | "readwrite" }): Promise<string>;
  /** Vrai si l'autre est le même dossier, au même endroit. */
  isSameEntry(autre: { name: string; kind?: string }): Promise<boolean>;
}

/** Une entrée du dossier : un sous-dossier (kind « directory ») ou un fichier (kind « file »). */
type EntreeDeLaClasse = DossierDeLaClasse | FichierDeLaClasse;

/** Un évènement dont on connaît la cible : « EvenementSur<HTMLInputElement> » pour un champ, « EvenementSur<HTMLElement,
 *  KeyboardEvent> » pour une touche. Le navigateur dit seulement « une cible » : c'est au code qui pose l'écoute de
 *  savoir sur quoi il l'a posée, et il le dit une fois, au début de la fonction. */
type EvenementSur<Cible extends EventTarget, Sorte extends Event = Event> = Sorte & {
  readonly target: Cible;
  readonly currentTarget: Cible;
};

/** Les attributs donnés à el() (coeur/page.js) : « onclick », « onkeydown »… reçoivent l'évènement de leur nom ; tout
 *  autre attribut est écrit en texte. */
type AttributsDElement = {
  [Nom in keyof HTMLElementEventMap as `on${Nom}`]?: ((evenement: HTMLElementEventMap[Nom]) => unknown) | null;
} & { [attribut: string]: unknown };

/** Les accroches (coeur/crochets.js, où chacune est expliquée) : le nom, puis ce que l'annonce donne aux abonnés. Une
 *  accroche nouvelle s'ajoute ici ; un nom mal écrit ou une valeur oubliée arrête la vérification des types. */
interface AccrochesDeGlacis {
  "accueil:change": [changement: string];
  "appel:ecrit": [];
  "classe:niveaux": [];
  "classe:ouvrir": [];
  "dock:epingle": [cle: string];
  "dock:rendu": [];
  "dossier:branche": [dossier: DossierDeLaClasse | null];
  "dossier:recharge": [];
  "dossier:repris": [cle: string, avant: unknown, enCommun?: unknown];
  "ecriture:chargee": [];
  "edt:change": [changement: { edt?: boolean; jours?: string[] }];
  "eleve:efface": [prenom: string];
  "atelier:vider": [];
  "fenetres:fermees": [textes: { champ: string; texte: string }[]];
  "journee:rendu": [etat: { type: string }];
  "lecture:choisir": [];
  "lecture:choix": [];
  "lecture:sommaire": [];
  "metiers:change": [];
  "ordre:change": [fonctionnalite: string];
  "panneau:demande": [id: string];
  "panneau:fermeture": [id: string, panneau: HTMLElement | null];
  "panneau:ouvert": [panneau: HTMLElement, id: string, dejaOuvert: boolean];
  "preparer:ouvrir": [date: Date];
  "projecteur:demande": [auCentre: boolean];
  "profils:change": [niveau: string | undefined];
  "profils:quitte": [];
  rafraichir: [];
  "reglages:ouvrir": [];
  "rituels:rendu": [];
  "tableau:rendu": [];
  "presentation:change": [ouverte: boolean];
  "tbi:change": [actif: boolean];
  "verrou:ferme": [textes: { champ: string; texte: string }[]];
  "verrou:ouvert": [];
  "verrou:texte": [texte: { champ: string; texte: string }];
  "volet:ferme": [];
  "volet:ouvert": [contenu: string];
  "vue:affichee": [vue: string, avant: string];
  "vue:changee": [vue: string];
  "vue:quitter": [ancienneVue: string, vue: string];
  "zone:redessinee": [zone: string];
  message: [texteHtml: string, type: string | undefined];
}

/** Une partie d'un objet écrit en plusieurs modules (Store, Tableau, Numeration…), donnée à son declarerPartie : ses
 *  fonctions disent « this » pour l'objet entier. */
type PartieDObjet<Ensemble> = object & ThisType<Ensemble>;

/** Ce qu'un autre module peut remettre par « retablir » : des données de l'objet, une ou plusieurs, jamais ses fonctions.
 *  Un nom mal écrit, une fonction ou une valeur du mauvais type est refusé. */
type EtatDe<Objet> = {
  [Nom in keyof Objet as Objet[Nom] extends (...recus: never[]) => unknown ? never : Nom]?: Objet[Nom];
};

/** Les préférences d'un outil telles qu'elles sont relues : chaque réglage peut manquer (un poste ancien, un réglage
 *  ajouté depuis). L'outil les complète de ses valeurs de départ et rend alors sa forme entière. */
type PreferencesLues<Reglages> = Partial<Reglages> | undefined;
