/* Page : les petits outils que presque tous les modules emploient pour lire et écrire la page.
   · $ : le premier élément qui répond à un sélecteur CSS ;
  · elementExige : le même, quand l'élément doit être là (erreur claire sinon) ;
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

/** Comme $, pour un élément qui est forcément là parce que le code vient de l'écrire dans la page : on s'en sert tout
 *  de suite, sans conversion de type, et s'il manque l'erreur donne le sélecteur. Quand l'absence est possible (écran
 *  fermé, élément facultatif), garder $ et tester sa réponse.
 *  @param {string} selecteur @param {ParentNode} [racine] @returns {ElementDePage} */
const elementExige = (selecteur, racine = document) => {
  const element = racine.querySelector(selecteur);
  if (!element) throw new Error(`Élément introuvable dans la page : ${selecteur}`);
  return element;
};

/** Crée un élément : `el("div", {class: "carte"}, "texte")`. Un attribut qui commence par « on » (onclick…) devient
 *  un écouteur d'évènement.
 *  @template {keyof HTMLElementTagNameMap} Balise
 *  @param {Balise} balise @param {AttributsDElement} [attributs] @param {(string & TamponHtml) | ""} [contenu] un
 *  morceau html`…` ; un autre texte est refusé par la vérification des types et, dans la page, s'affiche tel quel
 *  @returns {HTMLElementTagNameMap[Balise]} l'élément de cette balise (HTMLIFrameElement pour « iframe »…) */
const el = (balise, attributs = {}, contenu = "") => {
  const element = document.createElement(balise);
  for (const [nom, valeur] of Object.entries(attributs)) {
    if (nom === "class") element.className = /** @type {string} */ (valeur);
    else if (nom.startsWith("on")) element.addEventListener(nom.slice(2), /** @type {EventListener} */ (valeur));
    else element.setAttribute(nom, /** @type {string} */ (valeur));
  }
  if (contenu) element.innerHTML = html`${contenu}`; // un morceau est posé tel quel, un texte ordinaire est échappé
  return element;
};

/** Les cinq signes du HTML et leur écriture en code. @type {Record<string, string>} */
const ENTITES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** Le texte échappé pour du HTML (& < > " ' deviennent &amp; &lt; &gt; &quot; &#39;) : un prénom ou un titre tapé
 *  par l'enseignant s'affiche tel quel, sans jamais devenir une balise. Le guillemet simple aussi, pour qu'un « l'école »
 *  posé dans un attribut écrit entre guillemets simples (title='…') ne le ferme pas : à l'écran, rien ne change.
 *  @param {unknown} texte @returns {string} */
const esc = texte => String(texte).replace(/[&<>"']/g, caractere => ENTITES[caractere]);

/** Une image intégrée (« data:image/…;base64,… ») venue d'un fichier : seule forme acceptée pour un src lu dans un
 *  fichier qu'un collègue a pu envoyer (séance de tableau, .tableau.json) ; sinon "" (rien ne s'affiche, rien ne se
 *  charge). Le SVG est accepté : affiché par une balise <img>, il n'exécute rien (banque d'images CP) ; le base64 n'a
 *  ni guillemet ni chevron. @param {unknown} source @returns {string} */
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
     « javascript: », « vbscript: » ou « data: » devient « about:blank » (elle ne mène nulle part), sauf une image
     « data:image/… » dans une balise d'image (<img>, <image> d'un dessin SVG) ;
   · dans un attribut sans guillemets : chaque signe autre qu'une lettre ou un chiffre est écrit en code (&#x…;) ;
   · parmi les attributs (« <input ${coche}> ») : seulement un morceau html`…` ou rien ; un texte y est refusé ;
   · dans un attribut d'évènement (onclick…) ou dans srcdoc : refusé (le navigateur y relirait le texte comme du
     programme ou comme une page).
   null et undefined ne posent rien ; false non plus (« ${actif && html`…`} »), sauf dans un attribut, où il s'écrit
   « false » comme dans un gabarit ordinaire (aria-pressed="false"). Ne sert pas dans <script> ni <style>. */

/** Un morceau de HTML déjà sûr. Une classe à part, et non une chaîne, pour que html le reconnaisse et ne l'échappe pas
 *  une seconde fois ; toString() le rend utilisable partout où une chaîne l'est (innerHTML, el(), insertAdjacentHTML).
 *  Pour la vérification des types (jsconfig.json), html et html.brut sont décrits comme rendant un texte tamponné, le
 *  type MorceauHtml de coeur/morceau-html.d.ts (« string & TamponHtml ») : il se pose là où un texte de HTML se pose,
 *  et un texte ordinaire n'en est pas un. Dans ce module, le nom MorceauHtml désigne la classe : le type s'y écrit donc
 *  « string & TamponHtml ». Ne pas lui appliquer les fonctions d'un texte. */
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
  "data",
]);
const ADRESSE_REFUSEE = /^(javascript|vbscript|data)\s*:/i,
  ADRESSE_IMAGE_INTEGREE = /^data:image\//i;
// une image en « data: » ne reste sans danger qu'affichée comme une image : <img src>, <image href> d'un dessin SVG (un
// SVG n'y exécute rien) ; dans un lien, un cadre ou un objet, un SVG est un document qui peut exécuter du programme
const BALISES_IMAGE = new Set(["img", "image"]);
const ADRESSE_NEUTRE = "about:blank";

/** L'endroit où tombe une valeur : dans le texte, parmi les attributs d'une balise, ou dans un attribut.
 *  @typedef {{sorte: "texte"} | {sorte: "balise"} | AttributCommence} Endroit */
/** Un attribut déjà commencé : son nom (en minuscules), sa valeur déjà écrite, son guillemet ("" s'il n'y en a pas)
 *  et le nom de sa balise (en minuscules).
 *  @typedef {{sorte: "attribut", nom: string, debut: string, guillemet: string, balise: string}} AttributCommence */
/** Où en est la lecture du HTML déjà écrit : jusqu'où il est lu, où commence la balise encore ouverte (-1 dans le
 *  texte), le guillemet de l'attribut en cours ("" hors guillemets) et si le dernier signe lu dans la balise est « = ».
 *  @typedef {{position: number, debutDeBalise: number, guillemet: string, apresEgal: boolean}} Lecture */

/** Poursuit la lecture du HTML écrit, signe par signe. Pourquoi pas chercher le dernier « < » et le premier « > » qui le
 *  suit : un attribut déjà écrit peut contenir « > » ou « < » entre guillemets (title="a > b"), qui ne ferment ni
 *  n'ouvrent rien. Un « < » en toute fin attend le signe suivant pour savoir s'il ouvre une balise.
 *  @param {Lecture} lecture modifiée sur place @param {string} ecrit le HTML écrit jusque-là */
function poursuivreLecture(lecture, ecrit) {
  for (; lecture.position < ecrit.length; lecture.position++) {
    const signe = ecrit[lecture.position];
    if (lecture.debutDeBalise >= 0) lireDansLaBalise(lecture, signe);
    else if (signe === "<" && lecture.position + 1 === ecrit.length) return;
    else if (signe === "<" && /[a-zA-Z]/.test(ecrit[lecture.position + 1])) lecture.debutDeBalise = lecture.position;
  }
}

/** Lit un signe d'une balise ouverte : un guillemet ne s'ouvre que juste après « = » (ailleurs, il fait partie d'une
 *  valeur sans guillemets), un « > » hors guillemets ferme la balise. @param {Lecture} lecture @param {string} signe */
function lireDansLaBalise(lecture, signe) {
  if (lecture.guillemet) {
    if (signe === lecture.guillemet) lecture.guillemet = "";
  } else if (signe === ">") lecture.debutDeBalise = -1;
  else if ((signe === '"' || signe === "'") && lecture.apresEgal) lecture.guillemet = signe;
  if (!/\s/.test(signe)) lecture.apresEgal = signe === "=" && !lecture.guillemet;
}

/** L'endroit de la page où tombe une valeur, d'après le HTML déjà écrit avant elle : « texte », « balise » (parmi les
 *  attributs) ou « attribut » (avec son nom, sa valeur déjà commencée et son guillemet, "" s'il n'y en a pas).
 *  Les valeurs déjà posées sont échappées : elles n'ont ni chevron ni guillemet qui tromperait la lecture.
 *  @param {string} avant le HTML écrit jusque-là @param {number} debutDeBalise où commence la balise encore ouverte,
 *  -1 dans le texte (voir poursuivreLecture) @returns {Endroit} */
function endroitDeLaValeur(avant, debutDeBalise) {
  if (debutDeBalise < 0) return { sorte: "texte" };
  const balise = avant.slice(debutDeBalise);
  const attribut = /\s([^\s"'<>\/=]+)\s*=\s*(?:"([^"]*)|'([^']*)|([^\s"'=<>`]*))$/.exec(balise);
  if (!attribut) return { sorte: "balise" };
  const [, nom, entreDoubles, entreSimples, sansGuillemets] = attribut,
    commun = { sorte: /** @type {"attribut"} */ ("attribut"), nom: nom.toLowerCase(), balise: nomDeBalise(balise) };
  if (entreDoubles !== undefined) return { ...commun, debut: entreDoubles, guillemet: '"' };
  if (entreSimples !== undefined) return { ...commun, debut: entreSimples, guillemet: "'" };
  return { ...commun, debut: sansGuillemets, guillemet: "" };
}

/** Le texte échappé pour un attribut : esc() entre guillemets ; sans guillemets autour, tout signe autre qu'une
 *  lettre ou un chiffre (une espace finirait l'attribut). Lettres et chiffres de toutes les écritures (\p{L}, \p{N}) ;
 *  le drapeau « u » lit un émoji comme un seul signe, écrit en un seul code (pas en deux moitiés qui ne veulent rien
 *  dire). @param {string} texte @param {string} guillemet @returns {string} */
function echapperPourAttribut(texte, guillemet) {
  if (guillemet) return esc(texte);
  return texte.replace(/[^\p{L}\p{N}]/gu, signe => `&#x${/** @type {number} */ (signe.codePointAt(0)).toString(16)};`);
}

/** Le nom d'une balise commencée (« <img src=… » → « img »), en minuscules. @param {string} balise @returns {string} */
const nomDeBalise = balise => (/^<([^\s/>]+)/.exec(balise)?.[1] ?? "").toLowerCase();

/** Vrai si une adresse mène à du programme (« javascript: »…), même déguisée par des espaces ou des caractères de
 *  contrôle, que le navigateur retire avant de la lire ; une image en « data: » n'est permise que dans une balise
 *  d'image. @param {string} adresse @param {string} balise le nom de la balise, en minuscules @returns {boolean} */
function adresseRefusee(adresse, balise) {
  const lue = adresse.replace(/[\u0000- \u007F]+/g, "");
  if (ADRESSE_IMAGE_INTEGREE.test(lue)) return !BALISES_IMAGE.has(balise);
  return ADRESSE_REFUSEE.test(lue);
}

/** Une valeur écrite dans un attribut : refusée dans un attribut d'évènement, rendue neutre si c'est une adresse qui
 *  mène à du programme, puis échappée. @param {string} texte @param {AttributCommence} endroit voir endroitDeLaValeur
 *  @returns {string} */
function valeurDAttribut(texte, endroit) {
  // un attribut d'évènement est relu comme du programme ; srcdoc, comme une page entière (ses &lt; y redeviennent <)
  if (endroit.nom.startsWith("on") || endroit.nom === "srcdoc")
    throw new TypeError(`html : une valeur ne peut pas être posée dans l'attribut « ${endroit.nom} ».`);
  const adresse = ATTRIBUTS_ADRESSE.has(endroit.nom) && adresseRefusee(endroit.debut + texte, endroit.balise);
  return echapperPourAttribut(adresse ? ADRESSE_NEUTRE : texte, endroit.guillemet);
}

/** Une valeur insérée, rendue sûre pour l'endroit où elle tombe (voir l'explication de html ci-dessus).
 *  @param {unknown} valeur @param {Endroit} endroit voir endroitDeLaValeur @returns {string} */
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
 *  @param {TemplateStringsArray} morceaux les morceaux de texte du gabarit @param {...unknown} valeurs @returns {string & TamponHtml} un MorceauHtml */
function html(morceaux, ...valeurs) {
  let ecrit = morceaux[0];
  /** @type {Lecture} */
  const lecture = { position: 0, debutDeBalise: -1, guillemet: "", apresEgal: false };
  valeurs.forEach((valeur, rang) => {
    poursuivreLecture(lecture, ecrit);
    ecrit += valeurEnHtml(valeur, endroitDeLaValeur(ecrit, lecture.debutDeBalise)) + morceaux[rang + 1];
  });
  return /** @type {string & TamponHtml} */ (/** @type {unknown} */ (new MorceauHtml(ecrit))); // texte tamponné : voir MorceauHtml
}

/** Marque comme sûr un HTML écrit dans le code (une constante, un pictogramme) pour le poser tel quel dans html`…`.
 *  Jamais un texte venu des données ou de l'enseignant : build/echappement.mjs le compte comme non échappé.
 *  @param {unknown} texteHtml @returns {string & TamponHtml} un MorceauHtml */
html.brut = texteHtml =>
  /** @type {string & TamponHtml} */ (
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

export { $, elementExige, el, esc, imageIntegree, html, paquetDeLaPage };
