/* Numéros de version : découper, comparer, écrire lisiblement.
   Couche : socle (coeur/). Fonctions pures, sans écran ni réseau ; offertes à mises-a-jour.js, qui les range dans MiseAJour.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : la même règle d'ordre est codée dans build/numeros.py et dans tauri/src-tauri/src/chemins.rs ; à part,
     elle se lit et se teste sans le reste des mises à jour. */

/** Un numéro découpé : les nombres de la version et les morceaux de sa préversion (vide pour une version finale).
 *  @typedef {{ n: number[], pre: string[] }} NumeroDecoupe */

/** Découpe un numéro façon « versionnage sémantique » (build/numeros.py) : 4.10 > 4.9 (nombre par nombre) ;
 *  une pré-version passe avant sa version finale : 6.0.0-alpha.2 < 6.0.0-alpha.10 < 6.0.0-rc.1 < 6.0.0 = 6.0.
 *  @param {unknown} numero @returns {NumeroDecoupe} */
function decouperNumero(numero) {
  const [base, preversion] = String(numero ?? "")
    .trim()
    .split("+")[0]
    .split(/-(.*)/s);
  return {
    n: base.split(".").map(morceau => parseInt(morceau, 10) || 0),
    pre: preversion ? preversion.split(".") : [],
  };
}

/** Compare deux préversions découpées (la fin du numéro après « - », coupée aux points) : rend -1, 0 ou 1 ; sans
 *  préversion, une version passe AVANT toutes ses préversions (6.0.0 est plus récente que 6.0.0-rc.1).
 *  @param {string[]} premiere @param {string[]} seconde @returns {number} */
function comparerPreversions(premiere, seconde) {
  if (!premiere.length || !seconde.length) return Math.sign(Number(!premiere.length) - Number(!seconde.length));
  for (let i = 0; i < Math.max(premiere.length, seconde.length); i++) {
    const partiePremier = premiere[i],
      partieSecond = seconde[i];
    if (partiePremier === undefined || partieSecond === undefined) return partiePremier === undefined ? -1 : 1;
    const premierEstNombre = /^\d+$/.test(partiePremier),
      secondEstNombre = /^\d+$/.test(partieSecond);
    if (premierEstNombre && secondEstNombre) {
      const ecart = +partiePremier - +partieSecond;
      if (ecart) return Math.sign(ecart);
    } else if (premierEstNombre !== secondEstNombre) return premierEstNombre ? -1 : 1;
    else if (partiePremier !== partieSecond) return partiePremier < partieSecond ? -1 : 1;
  }
  return 0;
}

/** Compare deux numéros de version : rend -1, 0 ou 1 (règles écrites au-dessus de decouperNumero).
 *  @param {unknown} premier @param {unknown} second @returns {number} */
function comparerNumeros(premier, second) {
  const premierDecoupe = decouperNumero(premier),
    secondDecoupe = decouperNumero(second);
  for (let i = 0; i < Math.max(premierDecoupe.n.length, secondDecoupe.n.length); i++) {
    const ecart = (premierDecoupe.n[i] || 0) - (secondDecoupe.n[i] || 0);
    if (ecart) return Math.sign(ecart);
  }
  return comparerPreversions(premierDecoupe.pre, secondDecoupe.pre);
}

/** Le numéro lisible : « 6.0.0-alpha.3 » → « 6.0 · préversion 3 », « 6.0.0-rc.1 » → « 6.0 · version candidate 1 »,
 *  « 6.0.0 » → « 6.0 ».
 *  @param {unknown} numero @returns {string} */
function libelleDuNumero(numero) {
  const { n: nombres, pre: preversion } = decouperNumero(numero);
  if (!nombres.length || !String(numero ?? "").trim()) return String(numero ?? "");
  const court = nombres.length >= 3 && nombres[2] === 0 ? `${nombres[0]}.${nombres[1] || 0}` : nombres.join(".");
  if (!preversion.length) return court;
  const noms = new Map([
    ["alpha", "préversion"],
    ["beta", "bêta"],
    ["rc", "version candidate"],
  ]);
  const nom = noms.get(preversion[0]) || preversion[0];
  return `${court} · ${nom}${preversion[1] ? " " + preversion.slice(1).join(".") : ""}`;
}

export { decouperNumero, comparerPreversions, comparerNumeros, libelleDuNumero };
