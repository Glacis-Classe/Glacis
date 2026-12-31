// couvre: coeur/sauvegardes.js coeur/sauvegardes-restauration.js coeur/stockage.js
/* Le disque refuse un instant une étape de la restauration (fichier tenu par la synchronisation ou l'antivirus), l'une après
   l'autre : le dossier est tout entier d'avant ou tout entier restauré, et ce que Glacis en dit est vrai. L'épreuve : classe-sauvegardee.mjs ;
   ici les étapes impaires, les paires dans le fichier « -suite ». */
import { eprouverLesRefus } from "./classe-sauvegardee.mjs";

eprouverLesRefus("un refus passager", { depuis: 1 });
