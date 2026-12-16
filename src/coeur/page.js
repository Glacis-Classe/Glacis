/* Page : les trois petits outils que presque tous les modules emploient pour lire et écrire la page.
   · $ : le premier élément qui répond à un sélecteur CSS ;
   · el : fabrique un élément (balise, attributs, contenu) ;
   · esc : rend un texte sans danger avant de le poser dans du HTML ;
   · html : fabrique un morceau de page (html`<b>${titre}</b>`) en échappant SEUL chaque valeur insérée ;
   · imageIntegree : n'accepte, pour une image venue d'un fichier, qu'une image écrite dans le fichier lui-même ;
   · paquetDeLaPage : lit un gros bloc rangé compressé dans la page (applis intégrées, banque CP, lecteur PDF).
   Couche : socle (coeur/). N'emploie aucun module ; employé par presque tous les modules.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : ces noms sont courts parce qu'ils reviennent des milliers de fois (table « Noms courts du code »
     de docs/GLOSSAIRE.md) ; ils vivent dans un module à leur nom pour qu'on les trouve sans chercher. */

/** Le premier élément qui répond au sélecteur, dans la page ou dans une partie de la page.
 *  @param {string} selecteur @param {ParentNode} [racine] @returns {?ElementDePage} */
const $ = (selecteur, racine = document) => racine.querySelector(selecteur);

/** Crée un élément : `el("div", {class: "carte"}, "texte")`. Un attribut qui commence par « on » (onclick…) devient
 *  un écouteur d'évènement.
 *  @template {keyof HTMLElementTagNameMap} Balise
 *  @param {Balise} balise @param {Object<string, *>} [attributs] @param {string} [html] du HTML, ou un morceau html`…`
 *  @returns {HTMLElementTagNameMap[Balise]} l'élément de cette balise (HTMLIFrameElement pour « iframe »…) */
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

/** Les cinq signes du HTML et leur écriture en code. @type {Record<string, string>} */
const ENTITES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** Le texte échappé pour du HTML (& < > " ' deviennent &amp; &lt; &gt; &quot; &#39;) : un prénom ou un titre tapé
 *  par l'enseignant s'affiche tel quel, sans jamais devenir une balise. Le guillemet simple aussi, pour qu'un « l'école »
 *  posé dans un attribut écrit entre guillemets simples (title='…') ne le ferme pas : à l'écran, rien ne change.
 *  @param {*} texte @returns {string} */
const esc = texte => String(texte).replace(/[&<>"']/g, caractere => ENTITES[caractere]);

/** Une image intégrée (« data:image/…;base64,… ») venue d'un fichier : seule forme acceptée pour un src lu dans un
 *  fichier qu'un collègue a pu envoyer (séance de tableau, .tableau.json) ; sinon "" (rien ne s'affiche, rien ne se
 *  charge). Le SVG est accepté : affiché par une balise <img>, il n'exécute rien (banque d'images CP) ; le base64 n'a
 *  ni guillemet ni chevron. @param {*} source @returns {string} */
const imageIntegree = source =>
  typeof source === "string" && /^data:image\/(png|jpeg|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]*$/.test(source)
    ? source
    : "";

/* ---------- html`…` : un gabarit qui échappe seul ----------
   Pourquoi : avec « zone.innerHTML = `<b>${esc(titre)}</b>` », il suffit d'oublier un esc() pour qu'un « < » tapé dans
   un titre casse l'écran ou y glisse du code. Avec html`<b>${titre}</b>`, c'est l'inverse : TOUTE valeur insérée est
   échappée, sauf un morceau déjà fabriqué par html`…` (ou marqué html.brut, réservé aux constantes du code). Un oubli
   donne au pire un « &lt;b&gt; » visible à l'écran, jamais du code.
   Ce que fait html selon l'endroit où tombe la valeur :
   · dans le texte : échappée ; un morceau html`…` est posé tel quel ; une liste est posée élément par élément ;
   · dans un attribut entre guillemets : échappée, guillemets simples compris ; une adresse (href, src…) en
     « javascript: », « vbscript: » ou « data: » autre qu'une image devient « about:blank » (elle ne mène nulle part) ;
   · dans un attribut sans guillemets : chaque signe autre qu'une lettre ou un chiffre est écrit en code (&#x…;) ;
   · parmi les attributs (« <input ${coche}> ») : seulement un morceau html`…` ou rien ; un texte y est refusé ;
   · dans un attribut d'évènement (onclick…) : refusé (le navigateur y relirait le texte comme du programme).
   null et undefined ne posent rien ; false non plus (« ${actif && html`…`} »), sauf dans un attribut, où il s'écrit
   « false » comme dans un gabarit ordinaire (aria-pressed="false"). Ne sert pas dans <script> ni <style>. */

/** Un morceau de HTML déjà sûr. Une classe à part, et non une chaîne, pour que html le reconnaisse et ne l'échappe pas
 *  une seconde fois ; toString() le rend utilisable partout où une chaîne l'est (innerHTML, el(), insertAdjacentHTML).
 *  Pour la vérification des types (jsconfig.json), html et html.brut sont décrits comme rendant un texte : c'est le seul
 *  emploi d'un morceau (le poser là où un texte de HTML se pose) ; ne pas lui appliquer les fonctions d'un texte. */
class MorceauHtml {
  /** @param {string} texte du HTML sûr */
  constructor(texte) {
    this.texte = texte;
  }
  toString() {
    return this.texte;
  }
}

// les attributs dont la valeur est une adresse : le navigateur peut y suivre un « javascript: »
const ATTRIBUTS_ADRESSE = new Set([
  "href",
  "src",
  "action",
  "formaction",
  "xlink:href",
  "poster",
  "cite",
  "background",
]);
// ce qui reste sans danger dans une adresse « data: » : une image (affichée par <img>, elle n'exécute rien)
const ADRESSE_REFUSEE = /^(javascript|vbscript|data(?!:image\/))\s*:/i;
const ADRESSE_NEUTRE = "about:blank";

/** L'endroit où tombe une valeur : dans le texte, parmi les attributs d'une balise, ou dans un attribut.
 *  @typedef {{sorte: "texte"} | {sorte: "balise"} | AttributCommence} Endroit */
/** Un attribut déjà commencé : son nom (en minuscules), sa valeur déjà écrite et son guillemet ("" s'il n'y en a pas).
 *  @typedef {{sorte: "attribut", nom: string, debut: string, guillemet: string}} AttributCommence */
/** L'endroit de la page où tombe une valeur, d'après le HTML déjà écrit avant elle : « texte », « balise » (parmi les
 *  attributs) ou « attribut » (avec son nom, sa valeur déjà commencée et son guillemet, "" s'il n'y en a pas).
 *  Les valeurs déjà posées sont échappées : elles n'ont ni chevron ni guillemet qui tromperait la lecture.
 *  @param {string} avant le HTML écrit jusque-là @returns {Endroit} */
function endroitDeLaValeur(avant) {
  const ouverture = avant.lastIndexOf("<");
  if (ouverture < 0 || avant.indexOf(">", ouverture) >= 0) return { sorte: "texte" };
  const balise = avant.slice(ouverture);
  if (!/^<[a-zA-Z]/.test(balise)) return { sorte: "texte" };
  const attribut = /\s([^\s"'<>\/=]+)\s*=\s*(?:"([^"]*)|'([^']*)|([^\s"'=<>`]*))$/.exec(balise);
  if (!attribut) return { sorte: "balise" };
  const [, nom, entreDoubles, entreSimples, sansGuillemets] = attribut;
  if (entreDoubles !== undefined)
    return { sorte: "attribut", nom: nom.toLowerCase(), debut: entreDoubles, guillemet: '"' };
  if (entreSimples !== undefined)
    return { sorte: "attribut", nom: nom.toLowerCase(), debut: entreSimples, guillemet: "'" };
  return { sorte: "attribut", nom: nom.toLowerCase(), debut: sansGuillemets, guillemet: "" };
}

/** Le texte échappé pour un attribut : esc() entre guillemets ; sans guillemets autour, tout signe autre qu'une
 *  lettre ou un chiffre (une espace finirait l'attribut). @param {string} texte @param {string} guillemet @returns {string} */
function echapperPourAttribut(texte, guillemet) {
  if (guillemet) return esc(texte);
  return texte.replace(/[^A-Za-z0-9À-￿]/g, signe => `&#x${/** @type {number} */ (signe.codePointAt(0)).toString(16)};`);
}

/** Vrai si une adresse mène à du programme (« javascript: »…), même déguisée par des espaces ou des caractères de
 *  contrôle, que le navigateur retire avant de la lire. @param {string} adresse @returns {boolean} */
function adresseRefusee(adresse) {
  return ADRESSE_REFUSEE.test(adresse.replace(/[\u0000- \u007F]+/g, ""));
}

/** Une valeur écrite dans un attribut : refusée dans un attribut d'évènement, rendue neutre si c'est une adresse qui
 *  mène à du programme, puis échappée. @param {string} texte @param {AttributCommence} endroit voir endroitDeLaValeur
 *  @returns {string} */
function valeurDAttribut(texte, endroit) {
  if (endroit.nom.startsWith("on"))
    throw new TypeError(`html : une valeur ne peut pas être posée dans l'attribut d'évènement « ${endroit.nom} ».`);
  const adresse = ATTRIBUTS_ADRESSE.has(endroit.nom) && adresseRefusee(endroit.debut + texte);
  return echapperPourAttribut(adresse ? ADRESSE_NEUTRE : texte, endroit.guillemet);
}

/** Une valeur insérée, rendue sûre pour l'endroit où elle tombe (voir l'explication de html ci-dessus).
 *  @param {*} valeur @param {Endroit} endroit voir endroitDeLaValeur @returns {string} */
function valeurEnHtml(valeur, endroit) {
  if (valeur === null || valeur === undefined) return "";
  if (valeur === false && endroit.sorte !== "attribut") return "";
  if (Array.isArray(valeur)) return valeur.map(element => valeurEnHtml(element, endroit)).join("");
  const morceau = valeur instanceof MorceauHtml;
  if (endroit.sorte === "texte") return morceau ? valeur.texte : esc(valeur);
  if (endroit.sorte === "attribut") return valeurDAttribut(String(valeur), endroit);
  if (morceau) return valeur.texte;
  if (valeur === "") return "";
  throw new TypeError("html : parmi les attributs d'une balise, seul un morceau html`…` peut être posé.");
}

/** Fabrique un morceau de page en échappant seul chaque valeur insérée : `zone.innerHTML = html\`<b>${titre}</b>\``.
 *  @param {TemplateStringsArray} morceaux les morceaux de texte du gabarit @param {...*} valeurs @returns {string} un MorceauHtml */
function html(morceaux, ...valeurs) {
  let ecrit = morceaux[0];
  valeurs.forEach((valeur, rang) => {
    ecrit += valeurEnHtml(valeur, endroitDeLaValeur(ecrit)) + morceaux[rang + 1];
  });
  return /** @type {string} */ (/** @type {unknown} */ (new MorceauHtml(ecrit))); // décrit comme un texte : voir MorceauHtml
}

/** Marque comme sûr un HTML écrit dans le code (une constante, un pictogramme) pour le poser tel quel dans html`…`.
 *  Jamais un texte venu des données ou de l'enseignant : build/echappement.mjs le compte comme non échappé.
 *  @param {*} texteHtml @returns {string} un MorceauHtml */
html.brut = texteHtml =>
  /** @type {string} */ (
    /** @type {unknown} */ (texteHtml instanceof MorceauHtml ? texteHtml : new MorceauHtml(String(texteHtml ?? "")))
  );

/* ---------- paquets : les gros blocs rangés compressés dans la page ----------
   Pourquoi : Glacis tient en un seul fichier qui s'ouvre hors ligne. Ses plus gros blocs (pages des applis intégrées,
   images de la banque CP, fil de lecture des PDF) y sont rangés compressés (gzip, écrit en base64) par
   build/construire.py, chacun dans une balise <script type="text/plain" id="…" data-paquet="gzip">, après le programme.
   Ils ne sont décompressés qu'au premier emploi (DecompressionStream, dans le navigateur) : la page pèse moins lourd et
   le programme démarre sans les lire. La balise est retirée une fois lue, le texte est gardé. */
/** @type {Map<string, Promise<string>>} les paquets déjà demandés, par identifiant de balise */
const PAQUETS_LUS = new Map();

/** Attend que la page soit lue jusqu'au bout : les paquets sont écrits après le programme. @returns {Promise<void>} */
const pageLueJusquauBout = () =>
  document.readyState === "loading"
    ? new Promise(fin => document.addEventListener("DOMContentLoaded", () => fin(), { once: true }))
    : Promise.resolve();

/** Lit et décompresse la balise d'un paquet, puis la retire de la page.
 *  @param {string} identifiant l'id de la balise @returns {Promise<string>} le texte d'origine */
async function decompresserPaquet(identifiant) {
  await pageLueJusquauBout();
  const balise = document.getElementById(identifiant);
  if (!balise) throw new Error(`paquet « ${identifiant} » absent de la page`);
  const binaire = atob(balise.textContent.trim()),
    octets = new Uint8Array(binaire.length);
  for (let rang = 0; rang < binaire.length; rang++) octets[rang] = binaire.charCodeAt(rang);
  const flux = new Blob([octets]).stream().pipeThrough(new DecompressionStream("gzip"));
  const texte = await new Response(flux).text();
  balise.remove(); // une seule copie en mémoire : le texte décompressé
  return texte;
}

/** Le texte d'un paquet de la page (`await paquetDeLaPage("pdfWorker")`), décompressé au premier emploi puis gardé.
 *  Un échec n'est pas gardé : la demande suivante réessaie. @param {string} identifiant @returns {Promise<string>} */
const paquetDeLaPage = identifiant => {
  if (!PAQUETS_LUS.has(identifiant))
    PAQUETS_LUS.set(
      identifiant,
      decompresserPaquet(identifiant).catch(erreur => {
        PAQUETS_LUS.delete(identifiant);
        throw erreur;
      })
    );
  return /** @type {Promise<string>} */ (PAQUETS_LUS.get(identifiant));
};

export { $, el, esc, imageIntegree, html, paquetDeLaPage };
