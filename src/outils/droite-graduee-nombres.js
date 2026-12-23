/* Droite graduée, nombres : l'écriture à la française des nombres de la droite et la taille de leur police.
   Couche : fonctions (outils/).
   Données : aucune (fonctions pures).
   Accroches : employé par outils/droite-graduee.js, droite-graduee-pion.js, droite-graduee-etiquettes.js et
     fractions.js (nombreEcritEnFrancais, aussi offert par droite-graduee.js).
   Pourquoi ainsi : sorti de droite-graduee.js pour que le pion et les étiquettes (modules voisins) l'emploient sans
     boucle d'importations. */

/** Écrit un nombre à la française (virgule, signe moins), arrondi au millième.
 *  @param {number} nombre le nombre
 *  @returns {string} par exemple « 2,5 » ou « −3 » */
const nombreEcritEnFrancais = nombre => {
  const texte = (Math.round(nombre * 1000) / 1000).toString();
  return (nombre < 0 ? "−" : "") + texte.replace("-", "").replace(".", ",");
};

/** La police des nombres rétrécit quand la droite a beaucoup de graduations.
 *  @param {number} graduations le nombre de graduations @returns {number} la taille de police (dans le dessin) */
function taillePoliceDesNombres(graduations) {
  if (graduations > 30) return 17;
  return graduations > 20 ? 21 : 26;
}

export { nombreEcritEnFrancais, taillePoliceDesNombres };
