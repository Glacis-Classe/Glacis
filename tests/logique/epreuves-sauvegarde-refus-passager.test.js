// couvre: coeur/sauvegardes.js coeur/sauvegardes-lecture.js coeur/sauvegardes-menage.js
/* Une sauvegarde pendant que le disque refuse un instant (fichier tenu par la synchronisation ou l'antivirus), à chaque étape : elle est entière et dans la
   liste, ou Glacis dit qu'elle a échoué ; les anciennes sont toujours là. L'épreuve : sauvegardes-posees.mjs. */
import { eprouverLaSauvegardeRefusee } from "./sauvegardes-posees.mjs";

eprouverLaSauvegardeRefusee(false);
