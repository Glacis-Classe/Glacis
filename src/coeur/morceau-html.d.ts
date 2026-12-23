/* Morceau de HTML : le type de ce que rendent html`…` et html.brut (coeur/page.js), pour le vérificateur des types
   (jsconfig.json). Rien ici n'est fabriqué dans la page : ce fichier décrit seulement.
   · MorceauHtml : un texte de HTML « tamponné », c'est-à-dire fabriqué par html`…` (qui échappe seul chaque valeur) ou
     marqué html.brut (une constante du code). Un texte ordinaire (string) n'en est pas un : TypeScript refuse de le
     prendre pour un MorceauHtml (« le type string n'a pas la propriété 'html tamponné par coeur/page.js' ») ;
   · build/typage.mjs compte, fichier par fichier, ce qui est posé comme HTML sans être un MorceauHtml
     (« zone.innerHTML = texte », outerHTML, insertAdjacentHTML, el(…, texte)) : aucun n'est permis.
   Pourquoi un texte tamponné, et non la classe MorceauHtml de page.js : innerHTML et insertAdjacentHTML n'acceptent
   qu'un texte dans les descriptions du navigateur. Un MorceauHtml reste donc un texte pour TypeScript (on peut le poser
   partout où un texte de HTML se pose), mais un texte qui porte un tampon que seul page.js appose. Dans la page, c'est
   un objet dont toString() rend le HTML : ne pas lui appliquer les fonctions d'un texte (length, slice, replace…), il
   ne sert qu'à être posé (innerHTML, el(), insertAdjacentHTML) ou inséré dans un autre html`…`. */

/** Le tampon : une propriété au nom impossible à écrire par mégarde, que seul coeur/page.js appose (par une
 *  conversion). Elle n'existe pas dans la page : elle ne sert qu'au vérificateur. */
interface TamponHtml {
  readonly "html tamponné par coeur/page.js": true;
}

/** Un morceau de HTML sûr, fabriqué par html`…` ou html.brut (coeur/page.js) : seule valeur à poser comme HTML. */
type MorceauHtml = string & TamponHtml;
