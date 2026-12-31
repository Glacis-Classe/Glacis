// couvre: coeur/sauvegardes.js coeur/sauvegardes-restauration.js coeur/stockage.js
/* La clé USB est retirée pendant une restauration, à chacune de ses étapes : plus rien ne répond, et tout parait absent. Glacis ne dit
   jamais que les données d'avant sont revenues ; la clé remise, le dossier est tout entier d'avant ou tout entier restauré.
   Ici les étapes impaires, les paires dans le fichier « -suite ». */
import { eprouverLesRefus } from "./classe-sauvegardee.mjs";

eprouverLesRefus("la clé est retirée", { parti: true, depuis: 1 });
