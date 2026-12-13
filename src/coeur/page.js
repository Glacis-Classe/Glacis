/* Page : les trois petits outils que presque tous les modules emploient pour lire et écrire la page.
   · $ : le premier élément qui répond à un sélecteur CSS ;
   · el : fabrique un élément (balise, attributs, contenu) ;
   · esc : rend un texte sans danger avant de le poser dans du HTML ;
   · imageIntegree : n'accepte, pour une image venue d'un fichier, qu'une image écrite dans le fichier lui-même.
   Couche : socle (coeur/). N'emploie aucun module ; employé par presque tous les modules.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : ces noms sont courts parce qu'ils reviennent des milliers de fois (table « Noms courts du code »
     de docs/GLOSSAIRE.md) ; ils vivent dans un module à leur nom pour qu'on les trouve sans chercher. */

/** Le premier élément qui répond au sélecteur, dans la page ou dans une partie de la page.
 *  @param {string} selecteur @param {ParentNode} [racine] @returns {?Element} */
const $ = (selecteur, racine = document) => racine.querySelector(selecteur);

/** Crée un élément : `el("div", {class: "carte"}, "texte")`. Un attribut qui commence par « on » (onclick…) devient
 *  un écouteur d'évènement.
 *  @param {string} balise @param {Object<string, *>} [attributs] @param {string} [html] @returns {HTMLElement} */
const el = (balise, attributs = {}, html = "") => {
  const element = document.createElement(balise);
  for (const [nom, valeur] of Object.entries(attributs)) {
    if (nom === "class") element.className = valeur;
    else if (nom.startsWith("on")) element.addEventListener(nom.slice(2), valeur);
    else element.setAttribute(nom, valeur);
  }
  if (html) element.innerHTML = html;
  return element;
};

/** Le texte échappé pour du HTML (& < > " deviennent &amp; &lt; &gt; &quot;) : un prénom ou un titre tapé par
 *  l'enseignant s'affiche tel quel, sans jamais devenir une balise. @param {*} texte @returns {string} */
const esc = texte =>
  String(texte).replace(/[&<>"]/g, caractere => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[caractere]);

/** Une image intégrée (« data:image/…;base64,… ») venue d'un fichier : seule forme acceptée pour un src lu dans un
 *  fichier qu'un collègue a pu envoyer (séance de tableau, .tableau.json) ; sinon "" (rien ne s'affiche, rien ne se
 *  charge). Le SVG est accepté : affiché par une balise <img>, il n'exécute rien (banque d'images CP) ; le base64 n'a
 *  ni guillemet ni chevron. @param {*} source @returns {string} */
const imageIntegree = source =>
  typeof source === "string" && /^data:image\/(png|jpeg|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]*$/.test(source)
    ? source
    : "";

export { $, el, esc, imageIntegree };
