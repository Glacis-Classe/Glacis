// couvre: coeur/sauvegardes.js coeur/sauvegardes-restauration.js coeur/stockage.js
/* La suite d'epreuves-restauration-refus-durable.test.js : la même épreuve, aux étapes paires. */
import { eprouverLesRefus } from "./classe-sauvegardee.mjs";

eprouverLesRefus("le dossier ne prend plus rien à partir de là", { durable: true, depuis: 2 });
