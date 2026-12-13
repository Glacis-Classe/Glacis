/* Noms de Glacis accessibles tels quels dans les pages des scénarios (tests/commun.py ; restructuration, lot 13).
   Injecté dans chaque page de test avant le chargement de Glacis. Depuis le lot 13, esbuild fabrique le programme comme
   une seule fonction : aucun nom de l'application n'est visible de la page, sauf l'objet window.Glacis (la vitrine,
   src/demarrage/vitrine.js). Quand la page pose window.Glacis, ce script rend chacun de ses noms accessible directement
   (« Store.get('prefs') » plutôt que « Glacis.Store.get('prefs') ») : les scénarios s'écrivent comme avant.
   - Chaque nom est un accesseur en lecture seule sur window : il rend la valeur du moment (Glacis.vue, Glacis.demarre…).
   - Remplacer une fonction de Glacis depuis un scénario (« toast = … ») ne la remplacerait plus pour les modules : c'est
     refusé (TypeError en mode strict, rien en mode ordinaire). Observer plutôt ce qu'elle fait (accroche, page).
   - Un nom absent de la vitrine donne « X is not defined » : l'ajouter avec « python3 build/vitrine.py --ajouter X ».
   - Relevé (VITRINE_RELEVE=fichier, voir tests/commun.py) : chaque nom lu est annoncé une fois dans la console
     (console.debug « vitrine:nom »), pour retrouver les noms que la suite emploie vraiment.
   Il ne change rien à ce que fait la page. */
(() => {
  const releve = /*RELEVE*/ false;
  const vus = new Set();
  Object.defineProperty(window, "Glacis", {
    configurable: true,
    get: () => undefined,
    set(vitrine) {
      Object.defineProperty(window, "Glacis", { value: vitrine, configurable: true, writable: false });
      for (const nom of Object.keys(vitrine)) {
        // un nom du navigateur (Navigation, Presentation) cède la place, comme avant le lot 13 (une constante du
        // programme le cachait)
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
