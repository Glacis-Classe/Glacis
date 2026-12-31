// couvre: coeur/sauvegardes.js coeur/sauvegardes-restauration.js coeur/sauvegardes-reprise.js coeur/stockage.js
/* Le courant est coupé pendant une restauration, avant chaque changement du dossier. Au démarrage suivant, le dossier est tout
   entier d'avant ou tout entier restauré, et l'état remplacé est gardé. L'épreuve : classe-sauvegardee.mjs ;
   ici les étapes impaires, les paires dans le fichier « -suite ». */
import { eprouverLesCoupures } from "./classe-sauvegardee.mjs";

eprouverLesCoupures(1);
