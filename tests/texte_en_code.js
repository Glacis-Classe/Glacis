/* Détecteur de texte fautif affiché à l'écran (tests/commun.py).
   Injecté dans chaque page de test, et dans ses cadres (les applis). Il cherche deux sortes de fautes, que rien d'autre ne
   signale, ni erreur dans la page ni contrôle du code :
   - une balise ou une entité lue en toutes lettres (« <svg… », « &#39; ») : du HTML passé par un texte ordinaire, ou
     échappé deux fois ;
   - une valeur perdue (« undefined », « NaN », « [object Object] ») : le programme a écrit ce qu'il n'avait pas.
   Il regarde chaque texte ajouté ou changé, et pour les valeurs perdues aussi ce que le programme écrit dans les champs de
   saisie et les listes de choix (un champ de nombre ou de date la refuse et reste vide : elle est perdue quand même), et ce
   que disent les bulles d'aide. Il le dit à la console ; commun.py en fait une erreur du scénario.
   Il ne change rien à ce que fait la page, et ne voit ni un dessin (canvas), ni une fenêtre ouverte puis écrite (window.open).
   Ne sont pas regardés : ce qui montre du code exprès (code, pre, journal des erreurs) et, pour les balises seulement, ce que l'enseignant tape
   (textarea, contenteditable). Un scénario qui met du code dans les données pour vérifier qu'il reste du texte le déclare :
   lancer(playwright, textes_pieges=True). */
(() => {
  if (window.__texteEnCode) return;
  window.__texteEnCode = true;
  const CODE =
    /<\/?(svg|span|b|i|div|button|p|br|small|strong|path|sup|sub|img|em|h[1-6]|li|ul|td|tr|input|label)\b[^<>]{0,200}>|&(lt|gt|amp|quot|#39|nbsp);/;
  const VALEUR_PERDUE = /undefined|NaN|\[object \w+\]/;
  // le journal des erreurs cite les messages du navigateur, qui contiennent eux-mêmes « undefined »
  const HORS_DE_VUE = "script, style, code, pre, noscript, template, .journalListe, #journalTexte";
  const TAPE_PAR_L_ENSEIGNANT = "textarea, [contenteditable]";
  const ATTRIBUTS_LUS = ["title", "placeholder", "aria-label", "alt"];

  // la page et les premières classes de l'élément : de quoi retrouver l'endroit
  const lieu = element =>
    location.pathname.split("/").pop() +
    " › " +
    element.tagName.toLowerCase() +
    (element.id ? "#" + element.id : "") +
    (typeof element.className === "string" && element.className
      ? "." + element.className.trim().split(/\s+/).join(".")
      : "");

  // la faute est dite à la console avec son endroit et les mots qui l'entourent
  const signaler = (element, endroit, texte, trouve) =>
    console.debug(
      "texte-en-code:" +
        lieu(element) +
        endroit +
        " : " +
        texte.slice(Math.max(0, trouve.index - 40), trouve.index + 80).trim()
    );

  // un texte de la page : une valeur perdue, ou une balise que l'enseignant n'a pas tapée
  const regarderTexte = noeud => {
    const texte = noeud.nodeValue ?? "";
    const parent = noeud.parentElement;
    const perdue = VALEUR_PERDUE.exec(texte);
    const trouve = perdue ?? CODE.exec(texte);
    if (!trouve || !parent || parent.closest(HORS_DE_VUE)) return;
    if (perdue || !parent.closest(TAPE_PAR_L_ENSEIGNANT)) signaler(parent, "", texte, trouve);
  };

  // un attribut lu à l'écran : bulle d'aide, invite d'un champ, nom dit aux lecteurs d'écran
  const regarderAttribut = (element, attribut) => {
    const texte = element.getAttribute(attribut) ?? "";
    const perdue = VALEUR_PERDUE.exec(texte);
    if (perdue) signaler(element, ` [${attribut}]`, texte, perdue);
  };

  // ce que le programme écrit dans un champ ou une liste, que le navigateur l'accepte ou non
  const regarderChamp = (champ, valeur) => {
    const perdue = VALEUR_PERDUE.exec(valeur);
    if (perdue && !champ.closest(HORS_DE_VUE)) signaler(champ, " [champ]", valeur, perdue);
  };

  // un élément seul : ses attributs et, pour un champ, sa valeur
  const regarderElement = element => {
    for (const attribut of ATTRIBUTS_LUS) if (element.hasAttribute(attribut)) regarderAttribut(element, attribut);
    if (element.matches("input")) regarderChamp(element, element.getAttribute("value") ?? "");
    if (element.matches("input, textarea")) regarderChamp(element, element.value);
  };

  // un élément ajouté arrive avec tout ce qu'il contient
  const regarderTout = racine => {
    if (racine.nodeType === Node.TEXT_NODE) return regarderTexte(racine);
    if (racine.nodeType !== Node.ELEMENT_NODE) return;
    regarderElement(racine);
    const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let noeud = marcheur.nextNode(); noeud; noeud = marcheur.nextNode())
      if (noeud.nodeType === Node.TEXT_NODE) regarderTexte(noeud);
      else regarderElement(noeud);
  };

  new MutationObserver(changements => {
    for (const changement of changements)
      if (changement.type === "characterData") regarderTexte(changement.target);
      else if (changement.type === "attributes") regarderAttribut(changement.target, changement.attributeName);
      else changement.addedNodes.forEach(regarderTout);
  }).observe(document, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRIBUTS_LUS,
  });

  // remplir un champ ne change pas la page aux yeux de l'observateur : ce que le programme y écrit est regardé au passage
  for (const type of [HTMLInputElement, HTMLTextAreaElement, HTMLSelectElement]) {
    const valeur = Object.getOwnPropertyDescriptor(type.prototype, "value");
    Object.defineProperty(type.prototype, "value", {
      ...valeur,
      set(nouvelle) {
        valeur.set.call(this, nouvelle);
        regarderChamp(this, String(nouvelle));
      },
    });
  }
})();
