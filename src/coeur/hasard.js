/* Le hasard équitable : mélanger une liste de sorte que chaque ordre ait la même chance.
   Couche : socle (coeur/), logique pure. N'emploie rien ; employé par les tirages d'élèves, les rituels et les outils.
   Données : aucune (le hasard seul).
   Accroches : aucune.
   Pourquoi ainsi : trier une liste avec un comparateur au hasard favorise certains ordres (les premiers bougent peu), et le
     résultat dépend du moteur du navigateur. Le mélange de Fisher-Yates est juste, et le même hasard donne le même
     résultat partout. */

/** Une copie de la liste dans un ordre tiré au hasard ; la liste reçue n'est pas modifiée.
 *  @template Element @param {readonly Element[]} liste @returns {Element[]} */
function melanger(liste) {
  const copie = [...liste];
  for (let rang = copie.length - 1; rang > 0; rang--) {
    const autre = Math.floor(Math.random() * (rang + 1));
    [copie[rang], copie[autre]] = [copie[autre], copie[rang]];
  }
  return copie;
}

export { melanger };
