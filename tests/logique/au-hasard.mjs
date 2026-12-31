/* Les essais au hasard : une même vérification jouée sur beaucoup de cas tirés au sort. Le tirage est toujours le même : un échec
   dit son numéro et se rejoue (HASARD_PREMIER=12 HASARD_TIRAGES=1). HASARD_TIRAGES=5000 en joue davantage, à la main.
   Pendant une partie, Math.random suit lui aussi ce tirage : les groupes ou les nombres que Glacis tire se rejouent. */

/** Un tirage au sort qui se rejoue (mulberry32) : la même graine donne la même suite. @param {number} graine */
const tirageDe = graine => () => {
  graine = (graine + 0x6d2b79f5) | 0;
  let melange = Math.imul(graine ^ (graine >>> 15), 1 | graine);
  melange = (melange + Math.imul(melange ^ (melange >>> 7), 61 | melange)) ^ melange;
  return ((melange ^ (melange >>> 14)) >>> 0) / 4294967296;
};
/** Joue « partie » `nombre` fois, chacune avec son tirage.
 *  @param {number} nombre @param {(sort: {hasard: () => number, entier: (minimum: number, maximum: number) => number,
 *    choisir: <Valeur>(liste: Valeur[]) => Valeur}) => void} partie */
function auHasard(nombre, partie) {
  const premier = +(process.env.HASARD_PREMIER || 1),
    dernier = premier + +(process.env.HASARD_TIRAGES || nombre) - 1,
    origine = Math.random;
  for (let graine = premier; graine <= dernier; graine++) {
    const hasard = tirageDe(graine),
      entier = (minimum, maximum) => minimum + Math.floor(hasard() * (maximum - minimum + 1)),
      choisir = liste => liste[entier(0, liste.length - 1)];
    Math.random = hasard;
    try {
      partie({ hasard, entier, choisir });
    } catch (erreur) {
      throw new Error(`tirage ${graine} : ${erreur.message}`, { cause: erreur });
    } finally {
      Math.random = origine;
    }
  }
}

export { auHasard };
