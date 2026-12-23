/* Applis : ce que le pont des applis (pont-applis.js) pose dans la fenêtre d'une appli, sans que TypeScript le connaisse
   d'avance (le principe est celui de coeur/navigateur.d.ts ; rien ici n'est fabriqué dans la page : ce fichier décrit
   seulement, pour le vérificateur). */

/** Ce que Glacis joint à un clic de sa barre de menus : le mode choisi (« mode »), ou la place du bouton dans le cadre
 *  de l'appli (« reglages », « aide »). */
interface DonneesDuPont {
  id?: string;
  x?: number;
  largeur?: number;
}

/** Ce que pont-applis.js offre à une appli (window.MaClasse) ; le guide est docs/APPLIS.md. */
interface PontDesApplis {
  version: number;
  /** L'appli, une fois le pont établi. */
  appli: { id: string; nom: string } | null;
  /** La version de Glacis, donnée avec la première réponse. */
  maClasse?: string;
  /** Vrai quand Glacis répond et que son dossier est connecté. */
  pret: Promise<boolean>;
  lire(chemin: string): Promise<string | null>;
  lireOctets(chemin: string): Promise<ArrayBuffer | null>;
  /** Le contenu d'un fichier JSON de l'appli (ou la valeur par défaut) : à vérifier avant de le lire. */
  lireJSON(chemin: string, defaut?: unknown): Promise<unknown>;
  ecrire(chemin: string, contenu: string | Blob | ArrayBuffer | ArrayBufferView): Promise<boolean>;
  ecrireJSON(chemin: string, valeur: unknown): Promise<boolean>;
  lister(chemin?: string): Promise<{ nom: string; dossier: boolean }[]>;
  supprimer(chemin: string): Promise<boolean>;
  fermer(): Promise<boolean>;
  barre(donneesBarre: object): Promise<boolean>;
  sur(nom: string, ecouteur: (donnees: DonneesDuPont) => void): void;
}

interface Window {
  /** Le pont entre une appli et Glacis, posé par pont-applis.js (absent avant son chargement). */
  MaClasse?: PontDesApplis;
}
