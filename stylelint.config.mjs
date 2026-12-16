/* Règles de Stylelint pour les feuilles de style de src/ : les mêmes que celles que build/plafonds.mjs compte (éditeurs :
   les écarts s'affichent au fil de l'écriture). Le plafond de chaque feuille est dans build/plafonds.json ; détail dans
   build/plafonds-css.mjs. */
import { reglesDesFeuilles } from "./build/plafonds-css.mjs";

export default { rules: reglesDesFeuilles };
