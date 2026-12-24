/* Détecteur de code affiché en toutes lettres (tests/commun.py).
   Injecté dans chaque page de test, et dans ses cadres (les applis). Une balise ou une entité lue à l'écran (« <svg… »,
   « &#39; ») vient d'un HTML passé par un texte ordinaire, ou échappé deux fois : rien d'autre ne le signale, ni erreur
   dans la page ni contrôle du code. Le détecteur regarde chaque texte ajouté ou changé, et le dit à la console ;
   commun.py en fait une erreur du scénario. Il ne change rien à ce que fait la page.
   Ne sont pas regardés : ce qui montre du code exprès (code, pre) et ce que l'enseignant tape (textarea,
   contenteditable). Un scénario qui met du code dans les données pour vérifier qu'il reste du texte le déclare :
   lancer(playwright, textes_pieges=True). */
(() => {
  if (window.__texteEnCode) return;
  window.__texteEnCode = true;
  const CODE =
    /<\/?(svg|span|b|i|div|button|p|br|small|strong|path|sup|sub|img|em|h[1-6]|li|ul|td|tr|input|label)\b[^<>]{0,200}>|&(lt|gt|amp|quot|#39|nbsp);/;
  const HORS_DE_VUE = "script, style, textarea, code, pre, [contenteditable], noscript, template";

  // la page et les premières classes de l'élément : de quoi retrouver l'endroit
  const lieu = element =>
    location.pathname.split("/").pop() +
    " › " +
    element.tagName.toLowerCase() +
    (element.id ? "#" + element.id : "") +
    (typeof element.className === "string" && element.className
      ? "." + element.className.trim().split(/\s+/).join(".")
      : "");

  // un texte fautif, hors de ce qui montre du code exprès, est dit à la console avec son endroit
  const regarder = noeud => {
    const trouve = CODE.exec(noeud.nodeValue ?? "");
    const parent = noeud.parentElement;
    if (!trouve || !parent || parent.closest(HORS_DE_VUE)) return;
    console.debug("texte-en-code:" + lieu(parent) + " : " + noeud.nodeValue.trim().slice(0, 120));
  };

  // un élément ajouté arrive avec tout ce qu'il contient
  const regarderTout = racine => {
    if (racine.nodeType === Node.TEXT_NODE) return regarder(racine);
    const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    for (let noeud = marcheur.nextNode(); noeud; noeud = marcheur.nextNode()) regarder(noeud);
  };

  new MutationObserver(changements => {
    for (const changement of changements)
      if (changement.type === "characterData") regarder(changement.target);
      else changement.addedNodes.forEach(regarderTout);
  }).observe(document, { childList: true, subtree: true, characterData: true });
})();
