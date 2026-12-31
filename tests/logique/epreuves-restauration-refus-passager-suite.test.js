// couvre: coeur/sauvegardes.js coeur/sauvegardes-restauration.js coeur/stockage.js
/* La suite d'epreuves-restauration-refus-passager.test.js : la même épreuve, aux étapes paires. */
import { eprouverLesRefus } from "./classe-sauvegardee.mjs";

eprouverLesRefus("un refus passager", { depuis: 2 });
