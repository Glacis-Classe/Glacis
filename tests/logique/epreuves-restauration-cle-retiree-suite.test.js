// couvre: coeur/sauvegardes.js coeur/sauvegardes-restauration.js coeur/stockage.js
/* La suite d'epreuves-restauration-cle-retiree.test.js : la même épreuve, aux étapes paires. */
import { eprouverLesRefus } from "./classe-sauvegardee.mjs";

eprouverLesRefus("la clé est retirée", { parti: true, depuis: 2 });
