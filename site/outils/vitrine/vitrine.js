/* Noms de Glacis accessibles tels quels dans les pages filmées et capturées (outils/vitrine/commun.py).
   Repris de tests/vitrine.js. Le programme de Glacis est une seule fonction : aucun de ses noms n'est visible de la page, sauf l'objet window.Glacis (la vitrine,
   src/demarrage/vitrine.js). Quand la page pose window.Glacis, ce script rend chacun de ses noms accessible directement
   (« Store.get('prefs') » plutôt que « Glacis.Store.get('prefs') ») : les scénarios s'écrivent comme avant.
   - Chaque nom est un accesseur en lecture seule sur window : il rend la valeur du moment.
   - Un nom du navigateur (Navigation) cède la place au nom de Glacis, comme avant la restructuration du programme.
   - Un nom absent de la vitrine donne « X is not defined » : il faut l'y ajouter
     (« python3 build/vitrine.py --ajouter X »), puis republier la page.
   Il ne change rien à ce que fait la page. */
(() => {
  const releve = false; // relevé des noms lus : utile seulement aux scénarios de tests/
  const vus = new Set();
  Object.defineProperty(window, "Glacis", {
    configurable: true,
    get: () => undefined,
    set(vitrine) {
      Object.defineProperty(window, "Glacis", { value: vitrine, configurable: true, writable: false });
      for (const nom of Object.keys(vitrine)) {
        // un nom du navigateur (Navigation, Presentation) cède la place, comme avant la restructuration du
        // programme (une constante le cachait)
        if (Object.getOwnPropertyDescriptor(window, nom)?.configurable === false) {
          console.warn("vitrine : " + nom + " est un nom du navigateur qui ne se remplace pas");
          continue;
        }
        Object.defineProperty(window, nom, {
          configurable: true,
          get() {
            if (releve && !vus.has(nom)) {
              vus.add(nom);
              console.debug("vitrine:" + nom);
            }
            return vitrine[nom];
          },
        });
      }
    },
  });
})();
