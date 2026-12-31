// couvre: coeur/sauvegardes.js coeur/sauvegardes-restauration.js coeur/stockage.js
/* Le disque ne prend plus rien à partir d'une étape de la restauration (plein, retiré, protégé), l'une après l'autre : le dossier est
   tout entier d'avant ou tout entier restauré, et ce que Glacis en dit est vrai. L'épreuve : classe-sauvegardee.mjs ;
   ici les étapes impaires, les paires dans le fichier « -suite ». */
import { eprouverLesRefus } from "./classe-sauvegardee.mjs";

eprouverLesRefus("le dossier ne prend plus rien à partir de là", { durable: true, depuis: 1 });
