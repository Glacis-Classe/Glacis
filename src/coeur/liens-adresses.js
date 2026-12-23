/* Les adresses des sites : lesquelles Glacis accepte d'ouvrir, et l'adresse à employer pour les afficher dans un cadre.
   Couche : socle (coeur/). N'emploie rien ; employé par liens-barre.js (ouvrir un site, créer un site) et par la
     vitrine (le cadre d'un site affiché dans Glacis).
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : coupé de liens-barre.js (plus de 400 lignes) ; ces deux règles ne dépendent d'aucun écran. */

/** Vrai si l'adresse est celle d'un vrai site web, que Glacis peut ouvrir : « http » ou « https », un nom de site, et
 *  jamais « localhost » ni « *.localhost » (la page de Glacis, ses applis et le canal des commandes de l'application
 *  Windows y vivent : un site affiché à ces adresses aurait les droits de Glacis). Même règle que site_web_permis
 *  (tauri/src-tauri/src/appli.rs). @param {string} adresse @returns {boolean} */
function siteWebPermis(adresse) {
  try {
    const url = new URL(adresse),
      hote = url.hostname.toLowerCase().replace(/\.+$/, "");
    return /^https?:$/.test(url.protocol) && hote !== "" && hote !== "localhost" && !hote.endsWith(".localhost");
  } catch {
    return false;
  }
}
/** Google refuse d'être affiché dans un cadre, sauf avec son adresse « intégrable » (igu=1) : on la prend toute seule
 *  @param {string} adresse @returns {string} */
function urlCadre(adresse) {
  try {
    const url = new URL(adresse);
    if (/(^|\.)google\.[a-z.]+$/i.test(url.hostname) && /^\/(webhp|search)?$/.test(url.pathname)) {
      if (url.pathname === "/") url.pathname = "/webhp";
      url.searchParams.set("igu", "1");
      return url.href;
    }
  } catch {
    // adresse illisible : on la rend telle quelle
  }
  return adresse;
}

export { siteWebPermis, urlCadre };
