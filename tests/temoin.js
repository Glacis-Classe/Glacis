/* Témoin des animations (tests/commun.py, durcissement du 21 novembre 2026).
   Injecté dans chaque page de test avant le chargement de Glacis. Il ne change rien à ce que fait la page : il note
   chaque animation lancée, pour qu'un scénario puisse demander « une animation a-t-elle été lancée sur cet élément
   depuis tel moment ? » au lieu de regarder, quelques millisecondes après un geste, si elle est « encore en cours »
   (sur une machine chargée, le regard arrive après la fin de l'animation et le scénario échoue à tort).
   - animations écrites en code (element.animate) : cible, composition (« add » pour une secousse ou un aimant qui
     s'ajoute à la transformation), durée, nombre d'images clés ;
   - animations et transitions des feuilles de style (événements animationstart et transitionrun) : cible, nom.
   Dans un scénario :
     … un geste à la souris ou au clavier (le témoin prend son repère tout seul à chaque appui) …
     await pg.evaluate("__temoin.vu('.manipulerBoite', 'geste', a => a.composite === 'add')")    # après, sans se presser
   ou, pour une action lancée par le scénario lui-même (pg.evaluate) :
     n = await pg.evaluate("__temoin.repere()") ; … l'action … ; await pg.evaluate(f"__temoin.vu('.balancePoidsPile', {n})")
   vu(cible, depuis, filtre) : cible = sélecteur (tous les éléments qui y répondent) ou élément ; une animation compte
   si elle a été lancée sur la cible ou sur un de ses descendants ; depuis = un repère, ou 'geste' (le dernier appui
   de souris, de doigt ou de touche). elements(cible, depuis, filtre) : combien d'éléments distincts ont été animés.
   Chaque note : {el, composite, duree, delai, images, props (propriétés des images clés), css, nom}.
   La liste est bornée (les 4 000 dernières).
   États passagers : g = __temoin.guetter(cible, classe) avant le geste, puis __temoin.guette(g) : la classe est-elle
   apparue sur l'élément depuis ? (un nombre montré 1,6 s puis caché : lu après coup, il avait déjà disparu) */
(() => {
  if (window.__temoin) return;
  const notes = []; // {n, el, composite, duree, delai, images, props, css, nom}
  let numero = 0,
    geste = 0;
  const noter = x => {
    x.n = ++numero;
    notes.push(x);
    if (notes.length > 4000) notes.splice(0, 1000);
  };
  const animer = Element.prototype.animate;
  Element.prototype.animate = function (images, options) {
    const a = animer.apply(this, arguments);
    try {
      const o = typeof options === "number" ? { duration: options } : options || {};
      const liste = Array.isArray(images) ? images : null;
      noter({
        el: this,
        composite: o.composite || "replace",
        duree: +o.duration || 0,
        delai: +o.delay || 0,
        images: liste
          ? liste.length
          : Object.values(images || {}).reduce((m, v) => Math.max(m, Array.isArray(v) ? v.length : 1), 0),
        props: liste ? [...new Set(liste.flatMap(k => Object.keys(k || {})))] : Object.keys(images || {}),
        css: false,
        nom: "",
      });
    } catch (e) {
      /* le témoin ne doit jamais gêner la page */
    }
    return a;
  };
  addEventListener(
    "animationstart",
    e =>
      noter({
        el: e.target,
        composite: "replace",
        duree: 0,
        delai: 0,
        images: 0,
        props: [],
        css: true,
        nom: e.animationName,
      }),
    true
  );
  addEventListener(
    "transitionrun",
    e =>
      noter({
        el: e.target,
        composite: "replace",
        duree: 0,
        delai: 0,
        images: 0,
        props: [e.propertyName],
        css: true,
        nom: e.propertyName,
      }),
    true
  );
  // le repère « geste » : pris à chaque appui (les animations lancées pendant un glisser ou au relâchement comptent)
  for (const t of ["pointerdown", "keydown"])
    addEventListener(
      t,
      e => {
        if (e.isTrusted) geste = numero;
      },
      true
    );
  const guets = [];
  window.__temoin = {
    repere() {
      return numero;
    },
    guetter(cible, classe) {
      const e = typeof cible === "string" ? document.querySelector(cible) : cible,
        g = { vu: !!e && e.classList.contains(classe) };
      if (e)
        new MutationObserver(() => {
          if (e.classList.contains(classe)) g.vu = true;
        }).observe(e, { attributes: true, attributeFilter: ["class"] });
      return guets.push(g) - 1;
    },
    guette(n) {
      return !!guets[n]?.vu;
    },
    depuis(n = 0, cible = null) {
      const d = n === "geste" ? geste : n;
      const c = !cible ? null : typeof cible === "string" ? [...document.querySelectorAll(cible)] : [cible];
      return notes.filter(x => x.n > d && (!c || c.some(e => e === x.el || e.contains(x.el))));
    },
    vu(cible, n = 0, filtre = null) {
      return this.depuis(n, cible).some(x => !filtre || filtre(x));
    },
    elements(cible, n = 0, filtre = null) {
      return new Set(
        this.depuis(n, cible)
          .filter(x => !filtre || filtre(x))
          .map(x => x.el)
      ).size;
    },
  };
})();
