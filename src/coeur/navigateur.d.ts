/* Navigateur : ce que la page emploie sans que TypeScript le connaisse d'avance (vérification des types du cœur,
   jsconfig.json). Rien ici n'est fabriqué dans la page : ce fichier décrit seulement, pour le vérificateur.
   · les fonctions du navigateur encore réservées à Chrome et Edge (choisir un dossier, enregistrer un fichier),
     qui manquent aux descriptions standard ;
   · ce que l'application de bureau (Tauri) ajoute à la fenêtre ;
   · la sentinelle de l'écran d'accueil (src/index.html), posée avant le programme ;
   · les cartes du monde (Geo, vendor/geo/geo.min.js), chargées par un <script> à part.
   Pourquoi ainsi : chaque nom est décrit une fois, ici, au lieu d'une conversion « any » à chaque emploi. */

/** Les commandes de l'application de bureau (src-tauri/src/lib.rs), présentes seulement dans l'application. */
interface TauriDeGlacis {
  core: {
    invoke(commande: string, args?: object, options?: object): Promise<any>;
    convertFileSrc(chemin: string, protocole?: string): string;
  };
  event?: { listen(nom: string, ecouteur: (evenement: { payload: any }) => void): Promise<() => void> };
  [autre: string]: any;
}

/** La sentinelle de l'écran d'accueil (src/index.html) : elle garde les erreurs survenues avant le programme. */
interface SentinelleDuDepart {
  pret: boolean;
  fini: boolean;
  journal?: boolean;
  erreurs: unknown[];
  dire(message: string, probleme?: boolean): void;
}

/** Une option du sélecteur de fichier « Enregistrer sous » de Chrome et Edge. */
interface ChoixDEnregistrement {
  suggestedName?: string;
  types?: { description?: string; accept: Record<string, string[]> }[];
}

interface Window {
  __TAURI__?: TauriDeGlacis;
  __depart?: SentinelleDuDepart;
  webkitAudioContext?: typeof AudioContext;
  /** Posé à vrai par les essais et l'export PDF : un document à imprimer se prépare sans partir à l'imprimante. */
  __sansImpression?: boolean;
  showDirectoryPicker?(options?: { id?: string; mode?: "read" | "readwrite" }): Promise<FileSystemDirectoryHandle>;
  showSaveFilePicker?(options?: ChoixDEnregistrement): Promise<FileSystemFileHandle>;
}

/* Les attributs data-… que Glacis pose toujours sur certains éléments (les autres restent « string | undefined »). */
interface DOMStringMap {
  /** data-type-widget : posé sur chaque widget de la grille de l'Accueil (journee/widgets.js). */
  typeWidget: string;
  /** data-taille : la taille d'un widget (petit, moyen, grand) ou du bouton qui la choisit. */
  taille: string;
}

interface Navigator {
  /** Mémoire du poste en Go (Chrome et Edge seulement). */
  deviceMemory?: number;
}

interface FileSystemDirectoryHandle {
  entries(): AsyncIterableIterator<[string, FileSystemDirectoryHandle | FileSystemFileHandle]>;
  values(): AsyncIterableIterator<FileSystemDirectoryHandle | FileSystemFileHandle>;
  [Symbol.asyncIterator](): AsyncIterableIterator<[string, FileSystemDirectoryHandle | FileSystemFileHandle]>;
}

declare function showSaveFilePicker(options?: ChoixDEnregistrement): Promise<FileSystemFileHandle>;

/* Dans la page de Glacis, un élément cherché par un sélecteur CSS est un élément HTML (div, bouton, champ…) : ces
   recherches rendent donc HTMLElement plutôt que le très général Element. Un dessin SVG cherché ainsi a les mêmes
   attributs utiles (dataset, style, classList). Les enfants d'un élément (children, firstElementChild) restent des
   Element : là, le code dit lui-même ce qu'il attend. */
interface ParentNode {
  querySelector<K extends keyof HTMLElementTagNameMap>(selecteurs: K): HTMLElementTagNameMap[K] | null;
  querySelector<E extends Element = HTMLElement>(selecteurs: string): E | null;
  querySelectorAll<K extends keyof HTMLElementTagNameMap>(selecteurs: K): NodeListOf<HTMLElementTagNameMap[K]>;
  querySelectorAll<E extends Element = HTMLElement>(selecteurs: string): NodeListOf<E>;
}

interface Element {
  closest<K extends keyof HTMLElementTagNameMap>(selecteurs: K): HTMLElementTagNameMap[K] | null;
  closest<E extends Element = HTMLElement>(selecteurs: string): E | null;
}

/* La cible d'un évènement, dans Glacis, est presque toujours un élément de la page (un bouton cliqué, un champ
   modifié) : ce qu'on y lit est décrit ici, facultatif, puisque la fenêtre et le document sont aussi des cibles. */
interface EventTarget {
  closest?<E extends Element = HTMLElement>(selecteurs: string): E | null;
  classList?: DOMTokenList;
  value?: string;
  checked?: boolean;
  files?: FileList | null;
}

/** Un élément trouvé par $ (coeur/page.js) : un élément HTML, qui peut être un champ de formulaire (value, checked…
 *  sont alors présents). */
type ElementDePage = HTMLElement &
  Partial<
    Pick<
      HTMLInputElement,
      | "value"
      | "checked"
      | "files"
      | "disabled"
      | "src"
      | "select"
      | "setSelectionRange"
      | "selectionStart"
      | "selectionEnd"
      | "placeholder"
      | "type"
    >
  > & {
    /* les souvenirs que le code pose sur un élément pour s'en servir au tour suivant (un par ligne) */
    _depuis?: any;
    _html?: any;
    _rendre?: any;
    _t?: any;
  };

declare const Geo: { geoArea(objet: object): number; [autre: string]: any };
