/* Le code devant un changement de l'emploi du temps : une seule inscription pour tous les gestes qui l'écrivent (la semaine,
   les périodes, les horaires, le classeur Excel, les fiches jointes, « Annuler »).
   Couche : fonctions (journee/). Emploie le socle ; employé par journee/ et preparer/.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : l'emploi du temps se montre à la classe, seul son changement est protégé. Le code est donc demandé au
     moment d'écrire, à chaque geste : rien n'est à fermer quand Glacis se verrouille. */
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";

/** Le code devant un changement de l'emploi du temps. */
const EMPLOI_DU_TEMPS = declarerEcranProtege("Emploi du temps", { seulementUnGeste: true });

export { EMPLOI_DU_TEMPS };
