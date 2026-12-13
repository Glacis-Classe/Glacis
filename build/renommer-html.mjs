/* Renommer un nom du HTML sans rien casser : une classe CSS (« prim »), un identifiant (« vTab ») ou un attribut
   « data- » (« data-c ») reçoit un nom entier, partout où la page le pose ou le lit, et l'outil prouve que rien d'autre
   n'a changé (procédure : docs/RENOMMER_LES_NOMS_HTML.md). build/renommer-proprietes.mjs fait la même chose pour les
   propriétés du JavaScript ; un nom du HTML, lui, se répond entre le JavaScript, les feuilles de style, la page
   principale, les scénarios et le mode d'emploi.

       node build/renommer-html.mjs --lister GENRE NOM     chaque emploi du nom (GENRE : classe, id ou data)
       node build/renommer-html.mjs --voir PLAN            dit ce qui serait fait, sans rien écrire
       node build/renommer-html.mjs PLAN                   applique le plan après les preuves
       node build/renommer-html.mjs --restes PLAN          les emplois des anciens noms qui restent

   Le plan, une consigne par ligne (« # » : commentaire) :
       classe prim boutonPrincipal          la classe « prim » devient « boutonPrincipal » partout
       id vTab vueTableaux                  l'identifiant « vTab » (et ses renvois : for=, aria-controls=, href="#…", url(#…))
       data c couleur src/eleves/appel.js   « data-c » devient « data-couleur » (et dataset.c → dataset.couleur), dans
                                            les fichiers nommés seulement ; sans fichier : partout
       - src/eleves/appel.js 12:40          cet emploi (position donnée par --lister) n'est pas le nom : il ne change pas
   Une consigne qui finit par « ! » dit que les noms fabriqués par morceaux (« "mt" + genre ») ont été relus.

   Où l'on cherche : le JavaScript de src/ (chaînes et gabarits, sélecteurs, classList, dataset), les feuilles de style,
   la page src/index.html, les scénarios de tests/, docs/manuel/scenes.json et les scripts Python de build/. Les applis
   intégrées (src/applis/integrees/) ne sont pas touchées : elles se corrigent dans leur propre dépôt.

   Quatre preuves, sinon rien n'est écrit :
   1. nom libre : le nouveau nom n'existe encore nulle part dans le dépôt (aucun fichier suivi par Git) ;
   2. correspondance inverse : dans chaque fichier changé, remettre l'ancien nom à la place du nouveau redonne le texte
      d'origine, octet pour octet (rien d'autre n'a bougé) ;
   3. même programme : un fichier JavaScript renommé a le même arbre que l'original, sauf dans le texte de chaînes et
      de gabarits et dans les noms lus par « dataset » (aucune variable ni aucune instruction ne change) ;
   4. pas de nom fabriqué : aucun morceau de chaîne collé à un « ${ … } » ou à un « + » ne peut former l'ancien nom,
      sauf consigne marquée « ! ».
   Ce que les preuves ne garantissent pas : qu'aucun emploi n'a été OUBLIÉ (un nom lu dans une variable, une classe
   écrite dans un texte libre). Pour les oublis : « --restes », les captures d'écran comparées avant et après
   (tests/captures.py --comparer) et les scénarios. */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as acorn from "acorn";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GENRES = new Set(["classe", "id", "data"]);
// un nom de classe ou d'identifiant ; un nom d'attribut « data- » s'écrit en minuscules, mots liés par des tirets
const FORME_NOM = { classe: /^[A-Za-z][\w-]*$/, id: /^[A-Za-z][\w-]*$/, data: /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/ };
const LONGUEUR_MINIMALE = { classe: 5, id: 6, data: 3 };
// remplace chaque « ${ … } » d'un gabarit : un nom collé à lui est fabriqué par morceaux
const TROU = "\u0001";
const BORD = "[\\w-]";
const METHODES_DE_SELECTEUR = new Set(["querySelector", "querySelectorAll", "closest", "matches"]);
const METHODES_DE_CLASSE = new Set(["add", "remove", "toggle", "contains", "replace"]);
// les attributs qui renvoient à un identifiant (une liste de noms séparés par des espaces)
const RENVOIS_D_ID = "for|list|form|aria-labelledby|aria-controls|aria-describedby|aria-owns|aria-activedescendant";

/* ---------------------------------------------------------------------------------------------------------------
   Les fichiers
   --------------------------------------------------------------------------------------------------------------- */

/** Les fichiers suivis par Git (chemins relatifs à la racine). */
function fichiersSuivis() {
  return execFileSync("git", ["ls-files"], { cwd: RACINE, encoding: "utf8" }).split("\n").filter(Boolean);
}

/** Les fichiers où un nom du HTML peut être posé ou lu, avec leur sorte (« js », « css », « page », « texte »). */
function fichiersAFouiller() {
  const sortes = [];
  for (const chemin of fichiersSuivis()) {
    if (chemin.startsWith("src/applis/integrees/")) continue;
    if (chemin.startsWith("src/")) {
      if (chemin.endsWith(".js")) sortes.push({ chemin, sorte: "js" });
      else if (chemin.endsWith(".css")) sortes.push({ chemin, sorte: "css" });
      else if (chemin.endsWith(".html")) sortes.push({ chemin, sorte: "page" });
    } else if (/^tests\/.*\.(js|mjs)$/.test(chemin) && !chemin.includes("/sorties/"))
      sortes.push({ chemin, sorte: "js" });
    else if (/^tests\/.*\.py$/.test(chemin) && !chemin.includes("/sorties/")) sortes.push({ chemin, sorte: "texte" });
    else if (chemin === "docs/manuel/scenes.json" || /^build\/[^/]+\.py$/.test(chemin))
      sortes.push({ chemin, sorte: "texte" });
  }
  return sortes;
}

// les fichiers déjà renommés par une consigne précédente du plan, pas encore écrits : les suivantes partent d'eux
const RENOMMES = new Map();
// pour chaque fichier renommé, les changements faits (dans l'ordre) : de quoi retrouver une position d'origine
const CHANGEMENTS = new Map();

/** La position, dans le fichier d'origine, d'une position du texte renommé par les consignes précédentes : les
    positions d'un plan (« - » et « + ») se lisent toujours dans les fichiers tels qu'ils étaient avant lui. */
function positionDOrigine(chemin, position) {
  let retour = position;
  for (const { debut, ecart, longueur } of [...(CHANGEMENTS.get(chemin) ?? [])].reverse())
    if (retour >= debut + longueur) retour -= ecart;
  return retour;
}

/** Le texte d'origine d'un fichier, tel qu'il est sur le disque. */
function lireOrigine(chemin) {
  return fs.readFileSync(path.join(RACINE, chemin), "utf8");
}

/** Le texte d'un fichier du dépôt (dans son état renommé si une consigne précédente du plan l'a changé). */
function lire(chemin) {
  if (RENOMMES.has(chemin)) return RENOMMES.get(chemin);
  return fs.readFileSync(path.join(RACINE, chemin), "utf8");
}

/** Le texte où les parties qui correspondent à l'expression deviennent des espaces (les positions ne bougent pas). */
function effacer(texte, expression) {
  return texte.replace(expression, partie => partie.replace(/[^\n]/g, " "));
}

/** « nombre-de-cases » → « nombreDeCases » : le nom que « dataset » donne à un attribut « data-nombre-de-cases ». */
function enDataset(nom) {
  return nom.replace(/-([a-z0-9])/g, (_, lettre) => lettre.toUpperCase());
}

/** Un texte prêt à entrer dans une expression régulière. */
function echapper(texte) {
  return texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/* ---------------------------------------------------------------------------------------------------------------
   Trouver les emplois d'un nom dans un morceau de texte
   Un emploi : { debut, fin, sorte } (positions dans le morceau ; sorte : ce qui l'a fait reconnaître).
   --------------------------------------------------------------------------------------------------------------- */

/** Les mots d'une liste séparée par des espaces (valeur de « class », d'« aria-controls »…) qui valent le nom. */
function motsEgaux(texte, debutValeur, valeur, nom, sorte) {
  const emplois = [];
  for (const mot of valeur.matchAll(/[^\s]+/g)) {
    const debut = debutValeur + mot.index;
    if (mot[0] === nom) emplois.push({ debut, fin: debut + nom.length, sorte });
    // « pin${verdict} » : le nom collé à une partie calculée qu'on ne sait pas lire ; peut-être lui, à relire
    else if (mot[0].startsWith(nom + TROU)) emplois.push({ debut, fin: debut + nom.length, sorte, douteux: true });
  }
  return emplois;
}

/** Les valeurs d'un attribut du HTML (« class="…" ») : pour chacune, sa position et son texte. */
function valeursDAttribut(texte, attributs) {
  const expression = new RegExp(`(?<![\\w-])(?:${attributs})\\s*=\\s*(\\\\?["'])`, "g");
  const valeurs = [];
  for (const trouve of texte.matchAll(expression)) {
    const debut = trouve.index + trouve[0].length;
    // sans guillemet fermant, la valeur va jusqu'au bout du texte (« 'class="pbT' » complété ailleurs)
    const fin = texte.indexOf(trouve[1], debut);
    if (fin !== debut) valeurs.push({ debut, valeur: texte.slice(debut, fin < 0 ? texte.length : fin) });
  }
  return valeurs;
}

/** Chaque place d'une expression dans un texte, comme emploi : le nom est le groupe nommé « nom ». */
function placesDe(texte, expression, sorte) {
  return [...texte.matchAll(expression)].map(trouve => {
    const debut = trouve.index + trouve[0].indexOf(trouve.groups.nom, trouve[0].length - trouve.groups.nom.length - 2);
    return { debut, fin: debut + trouve.groups.nom.length, sorte };
  });
}

// les balises qu'un sélecteur peut coller devant une classe ou un identifiant (« button.prim », « section#vTab »)
const BALISES = new Set(
  "a b i p g li ul ol td tr th h1 h2 h3 h4 h5 h6 div span button input label select option textarea table section svg path rect circle line text img canvas details summary dialog kbd small strong em form header footer main nav article aside figure".split(
    " "
  )
);

// une suite de sélecteurs collés (« .btn.on », « div#top », « section.vue ») : le signe qui suit en fait partie ;
// une balise d'une seule lettre (« a », « b », « p ») ressemble trop à une variable pour compter
const CHAINE_DE_SELECTEURS = new RegExp(
  `^(?:[.#][\\w-]+|(?:${[...BALISES].filter(balise => balise.length > 1).join("|")}))(?:[.#][\\w-]+)*$`
);

/** Les places d'un sélecteur (« .nom » ou « #nom ») dans un texte. Collé à un mot, un tel signe peut aussi être une
    propriété du JavaScript (« action.prim ») : sauf dans un vrai sélecteur, il n'est sûr que derrière un autre
    sélecteur (« .btn.prim », « #top.on », « div.prim ») ; sinon il est marqué « douteux » (à relire). */
function placesDeSelecteur(texte, signe, nom, selecteurSur) {
  const expression = new RegExp(`(?<![&\\\\])\\${signe}(?<nom>${echapper(nom)})(?!${BORD})`, "g");
  return placesDe(texte, expression, selecteurSur ? "sélecteur" : "sélecteur dans une chaîne libre").map(emploi => {
    if (selecteurSur) return emploi;
    // la chaîne de sélecteurs juste devant (« .btn », « div.carte », « #top ») ; un mot du JavaScript (« objet.liste »,
    // « a.etat », « f().doc ») n'en est pas une
    const devant = texte.slice(0, emploi.debut - 1);
    const chaine = devant.match(/[\w.#-]*$/)[0];
    // devant rien : sûr, sauf après « ) », « ] », « * », « / » ou « ? » (« f().x », « *.txt », un chemin, « a?.x »)
    const sur = chaine ? CHAINE_DE_SELECTEURS.test(chaine) : !/[\])*/?]$/.test(devant);
    return sur ? emploi : { ...emploi, douteux: true };
  });
}

/** Les emplois d'une classe dans un texte qui peut contenir du HTML et des sélecteurs. */
function classesDuTexte(texte, nom, selecteurSur) {
  const emplois = [];
  for (const { debut, valeur } of valeursDAttribut(texte, "class|className"))
    emplois.push(...motsEgaux(texte, debut, valeur, nom, "attribut class"));
  emplois.push(...placesDeSelecteur(texte, ".", nom, selecteurSur));
  // « classList.contains('nom') » écrit dans le texte d'un scénario
  const methode = new RegExp(
    `classList\\.(?:add|remove|toggle|contains)\\(\\s*\\\\?["'](?<nom>${echapper(nom)})\\\\?["']`,
    "g"
  );
  emplois.push(...placesDe(texte, methode, "classList (texte)"));
  return emplois;
}

/** Les emplois d'un identifiant : « id="…" », ses renvois, « #nom » d'un sélecteur et « url(#nom) ». */
function identifiantsDuTexte(texte, nom, selecteurSur) {
  const emplois = [];
  for (const { debut, valeur } of valeursDAttribut(texte, "id"))
    emplois.push(...motsEgaux(texte, debut, valeur, nom, "attribut id"));
  for (const { debut, valeur } of valeursDAttribut(texte, RENVOIS_D_ID))
    emplois.push(...motsEgaux(texte, debut, valeur, nom, "renvoi à un identifiant"));
  for (const { debut, valeur } of valeursDAttribut(texte, "href|xlink:href"))
    if (valeur === "#" + nom) emplois.push({ debut: debut + 1, fin: debut + 1 + nom.length, sorte: "lien #" });
  const lien = new RegExp(`url\\(\\s*["']?#(?<nom>${echapper(nom)})(?!${BORD})`, "g");
  emplois.push(...placesDe(texte, lien, "url(#…)"));
  const parId = new RegExp(`getElementById\\(\\s*\\\\?["'](?<nom>${echapper(nom)})\\\\?["']`, "g");
  emplois.push(...placesDe(texte, parId, "getElementById (texte)"));
  const deja = new Set(emplois.map(emploi => emploi.debut));
  for (const emploi of placesDeSelecteur(texte, "#", nom, selecteurSur))
    if (!deja.has(emploi.debut)) emplois.push(emploi);
  return emplois;
}

/** Les emplois d'un attribut « data-nom » : dans le HTML, un sélecteur, getAttribute, et « dataset.nom » écrit en texte. */
function donneesDuTexte(texte, nom) {
  const attribut = new RegExp(`(?<![\\w-])data-(?<nom>${echapper(nom)})(?!${BORD})`, "g");
  const lecture = new RegExp(`dataset\\.(?<nom>${echapper(enDataset(nom))})(?![\\w$])`, "g");
  const crochets = new RegExp(`dataset\\[\\s*["'](?<nom>${echapper(enDataset(nom))})["']\\s*\\]`, "g");
  return [
    ...placesDe(texte, attribut, "attribut data-"),
    ...placesDe(texte, lecture, "dataset (texte)").map(emploi => ({ ...emploi, dataset: true })),
    ...placesDe(texte, crochets, "dataset (texte)").map(emploi => ({ ...emploi, dataset: true })),
  ];
}

/** Les emplois d'un nom dans un morceau de texte, selon son genre. « selecteurSur » : le texte est un sélecteur. */
function emploisDuTexte(texte, genre, nom, selecteurSur = false) {
  if (genre === "classe") return classesDuTexte(texte, nom, selecteurSur);
  if (genre === "id") return identifiantsDuTexte(texte, nom, selecteurSur);
  return donneesDuTexte(texte, nom);
}

/* ---------------------------------------------------------------------------------------------------------------
   Le JavaScript : chaque chaîne et chaque gabarit, lus dans leur contexte
   --------------------------------------------------------------------------------------------------------------- */

/** Lit un fichier JavaScript : module si possible, sinon script. */
function lireArbre(texte) {
  const options = { ecmaVersion: "latest", locations: true, allowHashBang: true };
  try {
    return acorn.parse(texte, { ...options, sourceType: "module" });
  } catch {
    return acorn.parse(texte, { ...options, sourceType: "script" });
  }
}

/** Ce qu'on sait d'une partie calculée d'un gabarit : commence-t-elle toujours par une espace (ou rien), finit-elle
    toujours par une espace (ou rien) ? Seules les chaînes, gabarits, « a ? b : c » et « a || b » se lisent. */
function bordsDe(expression) {
  if (expression.type === "Literal" && typeof expression.value === "string") {
    const texte = expression.value;
    return { debut: texte === "" || /^\s/.test(texte), fin: texte === "" || /\s$/.test(texte) };
  }
  if (expression.type === "TemplateLiteral") {
    const premier = expression.quasis[0].value.cooked ?? "";
    const dernier = expression.quasis.at(-1).value.cooked ?? "";
    const vide = expression.quasis.length === 1 && premier === "";
    return { debut: vide || /^\s/.test(premier), fin: vide || /\s$/.test(dernier) };
  }
  if (expression.type === "BinaryExpression" && expression.operator === "+")
    return { debut: bordsDe(expression.left).debut, fin: bordsDe(expression.right).fin };
  if (expression.type === "ConditionalExpression") {
    const [oui, non] = [bordsDe(expression.consequent), bordsDe(expression.alternate)];
    return { debut: oui.debut && non.debut, fin: oui.fin && non.fin };
  }
  return { debut: false, fin: false };
}

/** Le texte brut d'une chaîne ou d'un gabarit (TROU à la place de chaque « ${ … } ») et, pour chaque position de ce
    texte, la position dans le fichier. null si le nœud n'est ni une chaîne ni un gabarit. */
function texteBrut(noeud, source) {
  const morceaux =
    noeud.type === "Literal" && typeof noeud.value === "string"
      ? [{ debut: noeud.start + 1, fin: noeud.end - 1 }]
      : noeud.type === "Literal" && noeud.regex // une expression régulière (/class="ntH1"/) : son motif se lit aussi
        ? [{ debut: noeud.start + 1, fin: noeud.start + 1 + noeud.regex.pattern.length }]
        : noeud.type === "TemplateLiteral"
          ? noeud.quasis.map(quasi => ({ debut: quasi.start, fin: quasi.end }))
          : null;
  if (!morceaux) return null;
  let texte = "";
  const places = [];
  morceaux.forEach((morceau, rang) => {
    if (rang > 0) {
      // un « ${ … } » qui commence (ou finit) toujours par une espace ne colle pas au mot voisin : « prim${x ? " on" : ""} »
      const bords = bordsDe(noeud.expressions[rang - 1]);
      texte += (bords.debut ? " " : TROU) + (bords.fin ? " " : TROU);
      places.push(-1, -1);
    }
    for (let i = morceau.debut; i < morceau.fin; i++) places.push(i);
    texte += source.slice(morceau.debut, morceau.fin);
  });
  return { texte, places };
}

/** Le rôle d'une chaîne d'après son parent : « selecteur », « classes » (une liste de classes), « nom-seul » (un
    identifiant entier) ou « libre ». */
function roleDe(noeud, parent) {
  if (!parent) return "libre";
  // « $("#vTab") », « $$(".btn") » : les raccourcis de querySelector (coeur/temps.js)
  if (
    parent.type === "CallExpression" &&
    parent.callee.type === "Identifier" &&
    ["$", "$$"].includes(parent.callee.name)
  )
    return parent.arguments[0] === noeud ? "selecteur" : "libre";
  if (parent.type === "CallExpression" && parent.callee.type === "MemberExpression" && !parent.callee.computed) {
    const methode = parent.callee.property.name;
    const surClasses =
      parent.callee.object.type === "MemberExpression" && parent.callee.object.property?.name === "classList";
    if (surClasses && METHODES_DE_CLASSE.has(methode)) return "classes";
    if (METHODES_DE_SELECTEUR.has(methode) && parent.arguments[0] === noeud) return "selecteur";
    if (methode === "getElementById" && parent.arguments[0] === noeud) return "id-seul";
    if (methode === "setAttribute" && parent.arguments[1] === noeud) {
      const attribut = parent.arguments[0]?.value;
      if (attribut === "id") return "id-seul";
      if (attribut === "class") return "classes";
    }
  }
  const cle =
    parent.type === "Property"
      ? (parent.key.name ?? parent.key.value)
      : parent.type === "AssignmentExpression"
        ? parent.left.property?.name
        : null;
  if (cle && parent.value !== parent.key && (parent.value === noeud || parent.right === noeud)) {
    if (["class", "className", "classe", "classes"].includes(cle)) return "classes";
    if (cle === "id") return "id-seul";
  }
  return "libre";
}

/** Les emplois d'un nom dans une chaîne ou un gabarit, selon son rôle ; positions dans le texte brut. */
function emploisDeLaChaine(texte, role, genre, nom) {
  if (role === "classes" && genre === "classe") return motsEgaux(texte, 0, texte, nom, "liste de classes");
  if (role === "id-seul" && genre === "id")
    return texte === nom ? [{ debut: 0, fin: nom.length, sorte: "identifiant seul" }] : [];
  return emploisDuTexte(texte, genre, nom, role === "selecteur");
}

/** Parcourt un arbre en donnant à chaque nœud son parent. */
function parcourir(noeud, visiter, parent = null) {
  if (!noeud || typeof noeud.type !== "string") return;
  visiter(noeud, parent);
  for (const [cle, valeur] of Object.entries(noeud)) {
    if (cle === "loc") continue;
    if (Array.isArray(valeur)) valeur.forEach(enfant => parcourir(enfant, visiter, noeud));
    else if (valeur && typeof valeur.type === "string") parcourir(valeur, visiter, noeud);
  }
}

/** « element.dataset.nom » : le nom lu (un nœud Identifier), ou null. */
function lectureDataset(noeud) {
  const surDataset =
    noeud.type === "MemberExpression" &&
    noeud.object.type === "MemberExpression" &&
    noeud.object.property?.name === "dataset" &&
    !noeud.object.computed;
  return surDataset && !noeud.computed ? noeud.property : null;
}

/** Les emplois d'un nom dans un fichier JavaScript (positions dans le fichier), et les endroits à relire à la main. */
function emploisDuJavaScript(source, genre, nom) {
  const emplois = [];
  const aRelire = [];
  parcourir(lireArbre(source), (noeud, parent) => {
    const brut = texteBrut(noeud, source);
    if (brut && !(parent?.type === "TemplateLiteral")) {
      const trouves = emploisDeLaChaine(brut.texte, roleDe(noeud, parent), genre, nom);
      // un mot égal au nom, dans une chaîne qui n'est ni du HTML ni un sélecteur : peut-être une classe passée à une
      // fonction (« classe: "prim" », « actif ? " on" : "" »), peut-être une simple valeur ; à relire, inclus par « + »
      if (!trouves.length && genre !== "data")
        for (const mot of brut.texte.matchAll(/[^\s\u0001]+/g))
          if (mot[0] === nom && brut.places[mot.index] >= 0)
            aRelire.push({
              position: brut.places[mot.index],
              raison: "mot isolé dans une chaîne (« + » pour l'inclure)",
              mot: true,
            });
      for (const emploi of trouves) {
        const debut = brut.places[emploi.debut];
        if (debut < 0) continue;
        if (emploi.douteux) aRelire.push({ position: debut, raison: RAISON_DOUTEUX, mot: true });
        else emplois.push({ ...emploi, debut, fin: debut + (emploi.fin - emploi.debut) });
      }
    }
    if (genre !== "data") return;
    const nomLu = lectureDataset(noeud);
    if (nomLu?.name === enDataset(nom))
      emplois.push({ debut: nomLu.start, fin: nomLu.end, sorte: "dataset", dataset: true });
    if (
      noeud.type === "VariableDeclarator" &&
      noeud.id.type === "ObjectPattern" &&
      noeud.init?.property?.name === "dataset"
    )
      aRelire.push({ position: noeud.start, raison: "lecture de dataset par déstructuration" });
  });
  return { emplois, aRelire };
}

/* ---------------------------------------------------------------------------------------------------------------
   Les feuilles de style, la page principale et les autres textes
   --------------------------------------------------------------------------------------------------------------- */

/** Les emplois d'un nom dans une feuille de style : dans les sélecteurs, et « url(#…) » dans les déclarations. */
function emploisDeLaFeuille(texte, genre, nom) {
  const propre = effacer(effacer(texte, /\/\*[\s\S]*?\*\//g), /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g);
  const emplois = [];
  let debut = 0;
  for (let i = 0; i <= propre.length; i++) {
    const signe = propre[i];
    if (i < propre.length && signe !== "{" && signe !== "}" && signe !== ";") continue;
    const morceau = propre.slice(debut, i);
    // un en-tête de règle (avant « { ») est un sélecteur ; une déclaration ne peut renvoyer qu'à un identifiant
    const estSelecteur = signe === "{" && !morceau.trim().startsWith("@");
    const trouves = estSelecteur
      ? emploisDuTexte(morceau, genre, nom, true)
      : genre === "id"
        ? identifiantsDuTexte(morceau, nom, false).filter(emploi => emploi.sorte === "url(#…)")
        : [];
    emplois.push(
      ...trouves.map(emploi => ({
        ...emploi,
        debut: debut + emploi.debut,
        fin: debut + emploi.fin,
        sorte: "feuille de style : " + emploi.sorte,
      }))
    );
    debut = i + 1;
  }
  return emplois;
}

/** Les emplois d'un nom dans la page principale : son HTML, ses blocs <style> et ses <script> (lus comme JavaScript). */
function emploisDeLaPage(texte, genre, nom) {
  const emplois = [];
  const aRelire = [];
  const blocs = [...texte.matchAll(/<(script|style)\b[^>]*>([\s\S]*?)<\/\1>/g)];
  let html = texte;
  for (const bloc of blocs) {
    const debut = bloc.index + bloc[0].indexOf(">") + 1;
    html = html.slice(0, debut) + bloc[2].replace(/[^\n]/g, " ") + html.slice(debut + bloc[2].length);
    const decaler = emploi => ({ ...emploi, debut: debut + emploi.debut, fin: debut + emploi.fin });
    if (bloc[1] === "style") emplois.push(...emploisDeLaFeuille(bloc[2], genre, nom).map(decaler));
    else if (!/^\s*@@/.test(bloc[2]) && bloc[2].trim()) {
      const trouve = emploisDuJavaScript(bloc[2], genre, nom);
      emplois.push(...trouve.emplois.map(decaler));
      aRelire.push(...trouve.aRelire.map(relire => ({ ...relire, position: debut + relire.position })));
    }
  }
  emplois.push(...separerDouteux(emploisDuTexte(html, genre, nom, false), "page : ").emplois);
  return { emplois, aRelire };
}

const RAISON_DOUTEUX = "sélecteur collé à un mot, peut-être une propriété (« + » pour l'inclure)";

/** Sépare les emplois sûrs (gardés, avec leur sorte préfixée) des emplois douteux (à relire, inclus par « + »). */
function separerDouteux(trouves, prefixe) {
  return {
    emplois: trouves.filter(emploi => !emploi.douteux).map(emploi => ({ ...emploi, sorte: prefixe + emploi.sorte })),
    aRelire: trouves
      .filter(emploi => emploi.douteux)
      .map(emploi => ({ position: emploi.debut, raison: RAISON_DOUTEUX, mot: true })),
  };
}

/** Le texte d'un script Python où chaque commentaire (« # » hors d'une chaîne, à un nombre pair de guillemets du
    début de la ligne) devient des espaces : les positions ne bougent pas. */
function effacerCommentairesPython(texte) {
  return texte
    .split("\n")
    .map(ligne => {
      for (const trouve of ligne.matchAll(/#/g)) {
        const avant = ligne.slice(0, trouve.index);
        const pair = (avant.match(/"/g) ?? []).length % 2 === 0 && (avant.match(/'/g) ?? []).length % 2 === 0;
        if (pair && /(^|\s)$/.test(avant)) return avant + ligne.slice(trouve.index).replace(/./g, " ");
      }
      return ligne;
    })
    .join("\n");
}

/** Les emplois d'un nom dans un fichier, selon sa sorte. */
function emploisDuFichier({ chemin, sorte }, genre, nom) {
  const texte = lire(chemin);
  if (sorte === "js") return emploisDuJavaScript(texte, genre, nom);
  if (sorte === "page") return emploisDeLaPage(texte, genre, nom);
  if (sorte === "css") return { emplois: emploisDeLaFeuille(texte, genre, nom), aRelire: [] };
  // un script Python : ses commentaires ne sont ni du HTML ni des sélecteurs (« # … » hors d'une chaîne)
  const sansCommentaires = chemin.endsWith(".py") ? effacerCommentairesPython(texte) : texte;
  return separerDouteux(emploisDuTexte(sansCommentaires, genre, nom, false), "texte : ");
}

/* ---------------------------------------------------------------------------------------------------------------
   Les noms fabriqués par morceaux
   --------------------------------------------------------------------------------------------------------------- */

/** Les morceaux de chaîne collés à une partie calculée, qui pourraient former l'ancien nom : « "mt" + genre »,
    `mt${genre}`, `${x}G`. Un morceau qui finit (ou commence) par une espace ne colle à rien : il est ignoré. */
function nomsFabriques(chemin, source, nom) {
  const doutes = [];
  const noter = (position, morceau) => doutes.push({ chemin, position, morceau });
  parcourir(lireArbre(source), (noeud, parent) => {
    if (noeud.type === "TemplateLiteral")
      noeud.quasis.forEach((quasi, rang) => {
        const texte = source.slice(quasi.start, quasi.end);
        const avantTrou = rang < noeud.quasis.length - 1 ? texte.match(/[\w-]+$/)?.[0] : null;
        const apresTrou = rang > 0 ? texte.match(/^[\w-]+/)?.[0] : null;
        if (avantTrou && nom.startsWith(avantTrou) && avantTrou !== nom) noter(quasi.start, avantTrou + "${…}");
        if (apresTrou && nom.endsWith(apresTrou) && apresTrou !== nom) noter(quasi.start, "${…}" + apresTrou);
      });
    if (
      noeud.type === "Literal" &&
      typeof noeud.value === "string" &&
      parent?.type === "BinaryExpression" &&
      parent.operator === "+"
    ) {
      const aGauche = parent.left === noeud;
      const bout = aGauche ? noeud.value.match(/[\w-]+$/)?.[0] : noeud.value.match(/^[\w-]+/)?.[0];
      if (bout && bout !== nom && (aGauche ? nom.startsWith(bout) : nom.endsWith(bout)))
        noter(noeud.start, aGauche ? `"${bout}" + …` : `… + "${bout}"`);
    }
  });
  return doutes;
}

/* ---------------------------------------------------------------------------------------------------------------
   Le plan, les preuves, l'écriture
   --------------------------------------------------------------------------------------------------------------- */

/** Lit un plan : les consignes de renommage et les emplois exclus (« - fichier ligne:colonne »). */
function lirePlan(texte) {
  const consignes = [];
  const exclus = new Set();
  const inclus = new Set();
  for (const [rang, brute] of texte.split("\n").entries()) {
    const ligne = brute.replace(/#.*$/, "").trim();
    if (!ligne) continue;
    const exclu = ligne.match(/^([-+])\s+(\S+)\s+(\d+):(\d+)$/);
    if (exclu) {
      (exclu[1] === "-" ? exclus : inclus).add(`${exclu[2]} ${exclu[3]}:${exclu[4]}`);
      continue;
    }
    const [genre, ancien, nouveau, ...reste] = ligne.split(/\s+/);
    const relu = reste.at(-1) === "!";
    const fichiers = reste.filter(mot => mot !== "!");
    if (!GENRES.has(genre) || !ancien || !nouveau)
      throw new Error(`plan, ligne ${rang + 1} : « ${brute} » ne se comprend pas`);
    if (fichiers.length && genre !== "data")
      throw new Error(`plan, ligne ${rang + 1} : seuls les attributs data- se limitent à des fichiers`);
    consignes.push({ genre, ancien, nouveau, fichiers, relu });
  }
  return { consignes, exclus, inclus };
}

/** Ligne et colonne (à partir de 1) d'une position dans un texte. */
function ligneColonne(texte, position) {
  const avant = texte.slice(0, position);
  const ligne = avant.split("\n").length;
  return `${ligne}:${position - avant.lastIndexOf("\n")}`;
}

/** Les formes que prend un nom une fois écrit : « data-nom » et la lecture « dataset.nom » pour un attribut. */
function formesEcrites(genre, nom) {
  if (genre !== "data") return [nom];
  return [`data-${nom}`, `dataset.${enDataset(nom)}`, `dataset["${enDataset(nom)}"]`, `dataset['${enDataset(nom)}']`];
}

/** Preuve 1 : le nouveau nom n'apparaît encore nulle part (comme mot entier) dans les fichiers suivis. */
function prouverNomLibre({ genre, nouveau }, textes) {
  if (!FORME_NOM[genre].test(nouveau))
    throw new Error(
      `« ${nouveau} » n'a pas la forme d'un nom ${genre === "data" ? "data- (minuscules et tirets)" : "de " + genre}`
    );
  if (nouveau.length < LONGUEUR_MINIMALE[genre]) throw new Error(`« ${nouveau} » est encore trop court`);
  for (const forme of formesEcrites(genre, nouveau)) {
    const expression = new RegExp(`(?<![\\w$-])${echapper(forme)}(?![\\w-])`);
    for (const [chemin, texte] of textes)
      if (expression.test(texte)) throw new Error(`« ${forme} » existe déjà dans ${chemin} : choisir un autre nom`);
  }
}

/** Les textes de tous les fichiers suivis qui se lisent comme du texte (pour la preuve 1). */
function textesDuDepot() {
  const textes = new Map();
  for (const chemin of fichiersSuivis()) {
    if (chemin.endsWith(".md")) continue; // la documentation peut citer un nom prévu
    if (/\.(png|jpe?g|gif|webp|ico|pdf|woff2?|ttf|zip|gz|br|exe|xlsx|docx|odt|mp3|wav|ogg)$/i.test(chemin)) continue;
    try {
      textes.set(chemin, lire(chemin));
    } catch {
      /* fichier suivi mais absent de la copie de travail : rien à vérifier dedans */
    }
  }
  return textes;
}

/** Le texte renommé : chaque emploi (positions dans l'ordre) reçoit le nouveau nom ; « dataset » reçoit sa forme. */
function remplacer(texte, emplois, nouveau, genre) {
  let resultat = "";
  let curseur = 0;
  const changements = [];
  for (const emploi of [...emplois].sort((premier, second) => premier.debut - second.debut)) {
    const mot = emploi.dataset ? enDataset(nouveau) : nouveau;
    resultat += texte.slice(curseur, emploi.debut);
    changements.push({ debut: resultat.length, ecart: mot.length - (emploi.fin - emploi.debut), longueur: mot.length });
    resultat += mot;
    curseur = emploi.fin;
  }
  return { texte: resultat + texte.slice(curseur), changements };
}

/** Preuve 2 : remettre l'ancien nom à la place de chaque forme du nouveau redonne l'original, octet pour octet. */
function prouverInverse(original, renomme, { genre, ancien, nouveau }) {
  let retour = renomme;
  if (genre === "data") {
    // « data-nouveau » et la lecture « dataset.nouveau » (ou dataset["nouveau"]) seulement : le mot seul peut exister ailleurs
    retour = retour.replace(new RegExp(`(?<![\\w$-])data-${echapper(nouveau)}(?![\\w-])`, "g"), `data-${ancien}`);
    const lecture = new RegExp(`(dataset(?:\\.|\\[\\s*["']))${echapper(enDataset(nouveau))}(?![\\w$])`, "g");
    retour = retour.replace(lecture, (_, debut) => debut + enDataset(ancien));
  } else retour = retour.replace(new RegExp(`(?<![\\w$-])${echapper(nouveau)}(?![\\w-])`, "g"), ancien);
  if (retour !== original) {
    let i = 0;
    while (retour[i] === original[i]) i++;
    throw new Error(
      `la correspondance inverse ne redonne pas le fichier d'origine (vers « ${original.slice(Math.max(0, i - 40), i + 40)} »)`
    );
  }
}

/** Preuve 3 : deux arbres JavaScript identiques, sauf le texte des chaînes et les noms lus par « dataset ». */
function prouverMemeProgramme(original, renomme) {
  const ignorer = new Set(["start", "end", "loc", "raw"]);
  // compare deux morceaux d'arbre, champ par champ ; une chaîne ou un nom lu par « dataset » peut différer
  const comparer = (avant, apres) => {
    if (Array.isArray(avant)) {
      if (!Array.isArray(apres) || avant.length !== apres.length) throw new Error("structure différente (liste)");
      return avant.forEach((element, rang) => comparer(element, apres[rang]));
    }
    if (!avant || typeof avant !== "object") {
      if (avant !== apres)
        throw new Error(`valeur différente (${String(avant).slice(0, 40)} / ${String(apres).slice(0, 40)})`);
      return;
    }
    if (avant.type !== apres?.type) throw new Error(`structure différente (${avant.type} / ${apres?.type})`);
    if (avant.type === "Literal" && (typeof avant.value === "string" || avant.regex)) return;
    if (avant.type === "TemplateElement") return;
    if (lectureDataset(avant)) return comparer(avant.object, apres.object);
    for (const cle of new Set([...Object.keys(avant), ...Object.keys(apres)]))
      if (!ignorer.has(cle)) comparer(avant[cle], apres[cle]);
  };
  comparer(lireArbre(original), lireArbre(renomme));
}

/** Les emplois d'une consigne, fichier par fichier, sans les emplois exclus ; et ce qui est à relire à la main. */
function emploisDeLaConsigne(consigne, { exclus, inclus }, fichiers) {
  const parFichier = new Map();
  const aRelire = [];
  for (const fichier of fichiers) {
    if (consigne.fichiers.length && !consigne.fichiers.includes(fichier.chemin)) continue;
    const trouve = emploisDuFichier(fichier, consigne.genre, consigne.ancien);
    const texte = lire(fichier.chemin);
    const origine = lireOrigine(fichier.chemin);
    const place = position => `${fichier.chemin} ${ligneColonne(origine, positionDOrigine(fichier.chemin, position))}`;
    const gardes = trouve.emplois.filter(emploi => !exclus.has(place(emploi.debut)));
    // les mots isolés que le plan inclut (« + ») deviennent des emplois ; les autres restent à relire
    for (const relire of trouve.aRelire) {
      if (relire.mot && inclus.has(place(relire.position)))
        gardes.push({ debut: relire.position, fin: relire.position + consigne.ancien.length, sorte: "mot inclus" });
      else if (!exclus.has(place(relire.position))) aRelire.push(`${place(relire.position)} : ${relire.raison}`);
    }
    if (gardes.length) parFichier.set(fichier.chemin, gardes);
  }
  return { parFichier, aRelire };
}

/** Les noms fabriqués par morceaux qui pourraient former l'ancien nom (classe et identifiant : partout dans src/). */
function doutesDeLaConsigne(consigne, fichiers) {
  if (consigne.genre === "data") return [];
  const doutes = [];
  for (const fichier of fichiers.filter(fichier => fichier.sorte === "js")) {
    const texte = lire(fichier.chemin);
    for (const doute of nomsFabriques(fichier.chemin, texte, consigne.ancien))
      doutes.push(`${doute.chemin} ${ligneColonne(texte, doute.position)} : ${doute.morceau}`);
  }
  return doutes;
}

/** Applique un plan (ou le montre seulement) : chaque consigne, puis ses quatre preuves, puis l'écriture. */
function appliquerPlan(cheminPlan, voir) {
  const plan = lirePlan(fs.readFileSync(cheminPlan, "utf8"));
  const consignes = plan.consignes;
  const fichiers = fichiersAFouiller();
  const textes = textesDuDepot();
  for (const consigne of consignes) {
    prouverNomLibre(consigne, textes);
    const doutes = doutesDeLaConsigne(consigne, fichiers);
    if (doutes.length && !consigne.relu)
      throw new Error(
        `${consigne.genre} ${consigne.ancien} : nom peut-être fabriqué par morceaux, relire puis finir la consigne par « ! » :\n  ${doutes.join("\n  ")}`
      );
    const { parFichier, aRelire } = emploisDeLaConsigne(consigne, plan, fichiers);
    if (aRelire.length)
      console.log(`${consigne.genre} ${consigne.ancien} : à relire à la main :\n  ${aRelire.join("\n  ")}`);
    for (const [chemin, emplois] of parFichier) {
      const original = lire(chemin);
      const { texte: renomme, changements } = remplacer(original, emplois, consigne.nouveau, consigne.genre);
      prouverInverse(original, renomme, consigne);
      if (chemin.endsWith(".js")) prouverMemeProgramme(original, renomme);
      RENOMMES.set(chemin, renomme);
      CHANGEMENTS.set(chemin, [...(CHANGEMENTS.get(chemin) ?? []), ...changements]);
      textes.set(chemin, renomme);
    }
    const total = [...parFichier.values()].reduce((somme, liste) => somme + liste.length, 0);
    console.log(
      `${consigne.genre} ${consigne.ancien} → ${consigne.nouveau} : ${total} emploi(s) dans ${parFichier.size} fichier(s) ; nom libre, inverse exact, même programme`
    );
  }
  if (voir) return console.log("(rien n'est écrit)");
  for (const [chemin, texte] of RENOMMES) fs.writeFileSync(path.join(RACINE, chemin), texte);
  console.log("Écrit. Ensuite : --restes PLAN, captures comparées, scénarios, node build/noms.mjs --abaisser.");
}

/** Chaque emploi d'un nom, fichier par fichier, avec sa position et sa sorte. */
function lister(genre, nom) {
  if (!GENRES.has(genre)) throw new Error(`genre inconnu : « ${genre} » (classe, id ou data)`);
  for (const fichier of fichiersAFouiller()) {
    const texte = lire(fichier.chemin);
    const { emplois, aRelire } = emploisDuFichier(fichier, genre, nom);
    const lignes = texte.split("\n");
    for (const emploi of emplois) {
      const place = ligneColonne(texte, emploi.debut);
      const extrait = lignes[Number(place.split(":")[0]) - 1].trim().slice(0, 110);
      console.log(`${fichier.chemin} ${place}   ${emploi.sorte}   ${extrait}`);
    }
    for (const relire of aRelire)
      console.log(`${fichier.chemin} ${ligneColonne(texte, relire.position)}   À RELIRE : ${relire.raison}`);
  }
  if (genre !== "data")
    for (const doute of doutesDeLaConsigne({ genre, ancien: nom }, fichiersAFouiller()))
      console.log(`FABRIQUÉ ? ${doute}`);
}

/** Les anciens noms d'un plan qui restent comme mots entiers dans les fichiers fouillés (à justifier un par un). */
function restes(cheminPlan) {
  const { consignes } = lirePlan(fs.readFileSync(cheminPlan, "utf8"));
  for (const { genre, ancien } of consignes) {
    console.log(`# ${genre} « ${ancien} » : mots restants`);
    const expressions = formesEcrites(genre, ancien).map(
      forme => new RegExp(`(?<![\\w$-])${echapper(forme)}(?![\\w-])`)
    );
    for (const { chemin } of fichiersAFouiller())
      lire(chemin)
        .split("\n")
        .forEach((ligne, rang) => {
          if (expressions.some(expression => expression.test(ligne)))
            console.log(`${chemin}:${rang + 1}|${ligne.trim().slice(0, 120)}`);
        });
  }
}

/** Lit la commande et fait ce qu'elle demande. */
function principal() {
  const [premier, ...reste] = process.argv.slice(2);
  if (premier === "--lister" && reste.length === 2) return lister(reste[0], reste[1]);
  if (premier === "--voir" && reste.length === 1) return appliquerPlan(reste[0], true);
  if (premier === "--restes" && reste.length === 1) return restes(reste[0]);
  if (premier && !premier.startsWith("--") && !reste.length) return appliquerPlan(premier, false);
  throw new Error("usage : node build/renommer-html.mjs --lister GENRE NOM | --voir PLAN | PLAN | --restes PLAN");
}

if (import.meta.url === pathToFileURL(path.resolve(process.argv[1] ?? "")).href)
  try {
    principal();
  } catch (erreur) {
    console.error("Refusé : " + erreur.message);
    process.exit(1);
  }

export {
  emploisDuTexte,
  emploisDuJavaScript,
  emploisDeLaFeuille,
  nomsFabriques,
  prouverInverse,
  prouverMemeProgramme,
  lirePlan,
};
