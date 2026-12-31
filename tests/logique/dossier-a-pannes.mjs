/* Un dossier de la classe où tout peut mal se passer, pour les épreuves du stockage et des sauvegardes : le dossier en
   mémoire des tests, dont chaque accès (lire, lister, créer, écrire, retirer) est compté et peut être coupé ou refusé.

   - unDossier({ chemin: valeur }, nom) : un dossier en mémoire qui contient ces fichiers (un texte tel quel, sinon du JSON) ;
   - surveiller(dossier, regle) : le même dossier, vu à travers une panne. La règle reçoit chaque accès
     ({ geste, chemin, rang, change }) et rend COUPURE (tout s'arrête là, comme une coupure de courant : cet accès et les
     suivants ne répondent plus jamais), une erreur (l'accès est refusé avec elle), ou rien ; une promesse retient l'accès (un
     disque lent) ;
   - allumerGlacis(dossier) : Glacis démarre, sans rien savoir de la séance d'avant que ce que gardent le dossier et le
     navigateur ; branche le dossier comme au démarrage ;
   - couperPartout({ dossierDeDepart, geste, constater }) : rejoue le geste en le coupant avant son premier changement,
     puis avant le deuxième, et ainsi de suite jusqu'à ce qu'il aille au bout ; après chaque coupure, rallume et constate ;
   - refuserPartout({ dossierDeDepart, geste, constater, durable }) : la même chose, avec un refus au lieu d'une coupure ;
   - departRejouable(fabriquer) : le dossier de départ d'une de ces épreuves, préparé une fois et remis à neuf ensuite ;
   - photo(dossier) : tous les fichiers du dossier et leur texte.

   Comme dans un vrai navigateur, un fichier neuf existe vide dès qu'il est demandé, une écriture se fait dans un fichier
   voisin (« .crswap ») et ne prend sa place qu'à la fermeture, et un dossier s'efface fichier par fichier. */
import { Store, messages, relierUnDossier } from "./dossier-en-memoire.mjs";
import { DossierMemoire } from "../../src/accompagnement/dossier-en-memoire.js";
import { Dossier } from "../../src/coeur/stockage.js";

/** Ce que rend une règle pour tout arrêter : cet accès et les suivants ne répondent plus. */
const COUPURE = Symbol("coupure");
console.warn = () => {}; // chaque panne provoquée serait sinon écrite dans le rapport, avec sa trace

/** Les accès à un dossier surveillé, et la règle qui décide des pannes. */
class Surveillance {
  /** @param {(acces: {geste: string, chemin: string, rang: number, change: number}) => unknown} regle */
  constructor(regle) {
    this.regle = regle;
    this.acces = [];
    this.changements = 0;
    this.eteint = false;
    this.coupee = new Promise(prevenir => (this.prevenir = prevenir));
    this.muet = new Promise((_repondre, refuser) => (this.relacher = () => refuser(new Error("séance éteinte"))));
    this.muet.catch(() => {}); // une séance que rien n'attendait plus
  }
  /** Un accès au dossier : il passe, est refusé, ou coupe tout.
   *  @param {string} geste @param {string} chemin @param {boolean} change vrai si l'accès change le dossier */
  async passer(geste, chemin, change = false) {
    if (this.eteint) return this.muet;
    if (change) this.changements++;
    const acces = { geste, chemin, rang: this.acces.length + 1, change: change ? this.changements : 0 };
    this.acces.push(acces);
    const reponse = this.regle(acces),
      panne = reponse instanceof Promise ? await reponse : reponse;
    if (panne === COUPURE) {
      this.eteint = true;
      this.prevenir();
      return this.muet;
    }
    if (panne) throw panne;
  }
}

/** Un fichier vu à travers la surveillance. @param {object} fichier @param {Surveillance} surveillance @param {string} chemin */
function fichierSurveille(fichier, surveillance, chemin) {
  return Object.assign(Object.create(fichier), {
    /** Lit le fichier. */
    async getFile() {
      await surveillance.passer("lire", chemin);
      return fichier.getFile();
    },
    /** Ouvre l'écriture : le texte va dans un fichier voisin, qui prend la place du vrai à la fermeture. */
    async createWritable() {
      await surveillance.passer("ouvrir", chemin, true);
      const voisin = fichier.name + ".crswap";
      fichier.parent.poser(voisin, "");
      const ecriture = await fichier.createWritable();
      return {
        async write(donnees) {
          await surveillance.passer("remplir", chemin, true);
          await ecriture.write(donnees);
        },
        /** Le fichier voisin, complet, prend la place du vrai. */
        async close() {
          await surveillance.passer("fermer", chemin, true);
          fichier.parent.retirer(voisin);
          await ecriture.close();
        },
        async abort() {
          fichier.parent.retirer(voisin);
        },
      };
    },
  });
}

/** Tous les chemins d'un dossier, fichiers d'abord, chaque dossier après ce qu'il contient : l'ordre d'un effacement.
 *  @param {DossierMemoire} dossier @param {string} prefixe @returns {{parent: DossierMemoire, nom: string, chemin: string}[]} */
function aEffacer(dossier, prefixe) {
  return [...dossier.contenu].flatMap(([nom, entree]) => [
    ...(entree.kind === "directory" ? aEffacer(entree, prefixe + nom + "/") : []),
    { parent: dossier, nom, chemin: prefixe + nom },
  ]);
}

/** Un dossier vu à travers la surveillance. @param {DossierMemoire} dossier @param {Surveillance} surveillance @param {string} [prefixe] */
function dossierSurveille(dossier, surveillance, prefixe = "") {
  const surveille = (entree, chemin) =>
    entree.kind === "directory"
      ? dossierSurveille(entree, surveillance, chemin + "/")
      : fichierSurveille(entree, surveillance, chemin);
  /** Ouvre une entrée du dossier ; la créer compte pour un changement. */
  const ouvrir = async (nom, creer, genre, demander) => {
    const neuf = creer && !dossier.contenu.has(nom);
    await surveillance.passer(neuf ? "créer " + genre : "ouvrir " + genre, prefixe + nom, neuf);
    return surveille(await demander(), prefixe + nom);
  };
  return Object.assign(Object.create(dossier), {
    getDirectoryHandle: (nom, { create } = {}) =>
      ouvrir(nom, create, "un dossier", () => dossier.getDirectoryHandle(nom, { create })),
    getFileHandle: (nom, { create } = {}) =>
      ouvrir(nom, create, "un fichier", () => dossier.getFileHandle(nom, { create })),
    /** Retire une entrée ; un dossier s'efface fichier par fichier. */
    async removeEntry(nom, { recursive } = {}) {
      const entree = dossier.contenu.get(nom);
      if (entree?.kind === "directory" && entree.contenu.size) {
        if (!recursive) throw new DOMException(nom + " n'est pas vide", "InvalidModificationError");
        for (const dedans of aEffacer(entree, prefixe + nom + "/")) {
          await surveillance.passer("retirer", dedans.chemin, true);
          dedans.parent.contenu.delete(dedans.nom);
        }
      }
      await surveillance.passer("retirer", prefixe + nom, true);
      await dossier.removeEntry(nom);
    },
    /** Les entrées du dossier. */
    async *entries() {
      await surveillance.passer("lister", prefixe);
      for (const [nom, entree] of [...dossier.contenu]) yield [nom, surveille(entree, prefixe + nom)];
    },
    poser: (chemin, contenu) => dossier.poser(chemin, contenu),
  });
}

/** Un dossier en mémoire qui contient ces fichiers. @param {Record<string, unknown>} [fichiers] chemin → texte, ou valeur
 *  @param {string} [nom] */
function unDossier(fichiers = {}, nom = "Glacis") {
  const dossier = new DossierMemoire(nom);
  for (const [chemin, valeur] of Object.entries(fichiers))
    dossier.poser(chemin, typeof valeur === "string" ? valeur : JSON.stringify(valeur, null, 2));
  return dossier;
}

/** Le même dossier, vu à travers une panne. @param {DossierMemoire} dossier @param {(acces: object) => unknown} regle
 *  @returns {{dossier: DossierMemoire, surveillance: Surveillance}} */
function surveiller(dossier, regle = () => undefined) {
  const surveillance = new Surveillance(regle);
  return { dossier: dossierSurveille(dossier, surveillance), surveillance };
}

/** Oublie toute la séance (mémoire, écritures en attente), comme quand l'ordinateur s'éteint : ne restent que le dossier
 *  et ce que garde le navigateur. */
function eteindreGlacis() {
  const garde = Object.entries(localStorage);
  relierUnDossier(); // une séance neuve
  for (const [cle, valeur] of garde) localStorage.setItem(cle, valeur);
  Store.retablir({ dir: null });
  Object.assign(Store, { file: Promise.resolve(true), delaiReprise: 30000, verifieLe: 0 });
  Object.assign(Dossier, { donneesLues: false, nom: null });
}

/** Glacis démarre et branche ce dossier. Rend l'erreur si le branchement échoue.
 *  @param {DossierMemoire} dossier @returns {Promise<Error|undefined>} */
async function allumerGlacis(dossier) {
  eteindreGlacis();
  await Store.prechargerGros();
  try {
    await Dossier.brancher(dossier);
  } catch (erreur) {
    return erreur;
  } finally {
  }
}

/** Tous les fichiers d'un dossier et leur texte, rangés. @param {DossierMemoire} dossier @returns {Promise<Record<string, string>>} */
async function photo(dossier, prefixe = "") {
  const fichiers = {};
  for (const [nom, entree] of [...dossier.contenu].sort(([premier], [second]) => (premier < second ? -1 : 1)))
    if (entree.kind === "directory") Object.assign(fichiers, await photo(entree, prefixe + nom + "/"));
    else fichiers[prefixe + nom] = await entree.blob.text();
  return fichiers;
}

/** Le même dossier de départ, refait à chaque appel sans tout rejouer : la première fois, « fabriquer » le prépare ; ensuite,
 *  ses fichiers et ce que gardait le navigateur sont remis tels quels. @param {() => Promise<DossierMemoire>} fabriquer */
function departRejouable(fabriquer) {
  let fichiers, navigateur;
  return async () => {
    if (!fichiers) {
      fichiers = await photo(await fabriquer());
      navigateur = Object.entries(localStorage);
    }
    localStorage.clear();
    for (const [cle, valeur] of navigateur) localStorage.setItem(cle, valeur);
    return unDossier(fichiers);
  };
}

/** Laisse finir ce qui n'attend plus que son tour : une suite lancée sans être attendue, une reprise d'une milliseconde. Des tours,
 *  pas une durée : sur une machine chargée, ils s'allongent avec le reste. */
async function finDesSuites() {
  for (let tour = 0; tour < 4; tour++) await new Promise(fini => setTimeout(fini, 1));
}

/** Rejoue un geste en coupant tout avant son premier changement du dossier, puis avant le deuxième, etc., jusqu'à ce
 *  qu'il aille au bout. Après chaque coupure, Glacis est rallumé sur le même dossier, puis « constater » vérifie.
 *  @param {{dossierDeDepart: () => Promise<DossierMemoire>|DossierMemoire, geste: (dossier: DossierMemoire) => Promise<unknown>,
 *    constater: (dossier: DossierMemoire, coupure: string) => unknown, auMoment?: () => void, relacher?: boolean, depuis?: number, pas?: number}} epreuve
 *  auMoment : ce qui se passe encore à la coupure (une fenêtre fermée range le travail dans le navigateur) ;
 *  relacher : une fois l'épreuve jugée, ce que la séance coupée attendait encore échoue (un module qui range ses travaux à la
 *  file resterait sinon bloqué pour l'épreuve suivante, alors qu'un vrai redémarrage l'aurait remis à neuf)
 *  depuis, pas : une étape sur deux, quand l'épreuve est trop longue pour un seul fichier d'essai (dix secondes en tout)
 *  @returns {Promise<number>} le nombre de coupures essayées */
async function couperPartout({
  dossierDeDepart,
  geste,
  constater,
  auMoment = () => {},
  relacher = false,
  depuis = 1,
  pas = 1,
}) {
  for (let rang = depuis; ; rang += pas) {
    if (rang > 400) throw new Error("couperPartout : le geste ne finit jamais");
    eteindreGlacis();
    localStorage.clear();
    const vrai = await dossierDeDepart(),
      { dossier, surveillance } = surveiller(vrai, ({ change }) => (change === rang ? COUPURE : undefined));
    const fin = await Promise.race([geste(dossier).then(() => "au bout"), surveillance.coupee.then(() => "coupé")]);
    if (fin === "coupé") auMoment();
    await finDesSuites(); // ce que la séance coupée ferait encore bute sur le dossier muet avant qu'une autre commence
    const dernier = surveillance.acces.at(-1);
    const coupure = fin === "coupé" ? `coupé avant « ${dernier.geste} ${dernier.chemin} » (n° ${rang})` : "au bout";
    const erreur = await allumerGlacis(vrai);
    if (erreur) throw new Error(coupure + " : le dossier ne se rebranche pas", { cause: erreur });
    await constater(vrai, coupure);
    if (fin === "au bout") return (rang - depuis) / pas;
    if (!relacher) continue;
    surveillance.relacher();
    await finDesSuites();
  }
}

/** Rejoue un geste en lui refusant son premier changement du dossier, puis le deuxième, etc. (durable : ce changement et
 *  tous les suivants ; parti : à partir de là, plus rien ne répond, pas même une lecture, comme une clé retirée), jusqu'à ce
 *  que plus rien ne soit refusé. « constater » juge ce que le geste a rendu et a dit, sur la
 *  même séance. depuis, pas : comme pour couperPartout. @param {{depuis?: number, pas?: number, durable?: boolean,
 *    parti?: boolean, panne?: string, dossierDeDepart: () => Promise<DossierMemoire>|DossierMemoire,
 *    geste: (dossier: DossierMemoire) => Promise<unknown>,
 *    constater: (dossier: DossierMemoire, refus: string, rendu: unknown, dits: string[]) => unknown}} epreuve */
async function refuserPartout({
  durable = false,
  parti = false,
  panne = parti ? "NotFoundError" : "QuotaExceededError",
  dossierDeDepart,
  geste,
  constater,
  depuis = 1,
  pas = 1,
}) {
  const refuse = (change, rang) => (durable || parti ? change >= rang : change === rang);
  for (let rang = depuis; ; rang += pas) {
    if (rang > 400) throw new Error("refuserPartout : le geste ne finit jamais");
    eteindreGlacis();
    localStorage.clear();
    const vrai = await dossierDeDepart(),
      refuses = [];
    const { dossier } = surveiller(vrai, acces => {
      if (!refuse(acces.change, rang) && !(parti && refuses.length)) return;
      refuses.push(`« ${acces.geste} ${acces.chemin} » (n° ${rang})`);
      return new DOMException("panne d'essai", panne);
    });
    const rendu = await geste(dossier).catch(erreur => erreur);
    if (!refuses.length) return;
    await finDesSuites();
    await constater(vrai, (durable || parti ? "refusé à partir de " : "refusé : ") + refuses[0], rendu, [...messages]);
  }
}

export {
  COUPURE,
  Store,
  Dossier,
  allumerGlacis,
  couperPartout,
  departRejouable,
  eteindreGlacis,
  finDesSuites,
  messages,
  photo,
  refuserPartout,
  surveiller,
  unDossier,
};
