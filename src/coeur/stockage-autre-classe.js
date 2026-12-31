/* Changer de dossier de classe : un autre dossier, c'est une autre classe. Rien ne passe de l'une à l'autre, sauf un travail qui
   attend encore d'être enregistré, si l'enseignant dit que c'est la même.
   Couche : socle (coeur/). Une partie de Dossier (coeur/stockage.js), ajoutée par Dossier.declarerPartie : « this » est
     Dossier. Emploie les dialogues, les autres fenêtres et l'oubli d'une classe (oubli-de-la-classe.js).
   Données : n'écrit dans le dossier d'avant que ce qui attendait de l'être ; retient le dossier choisi et fait oublier au
     navigateur la classe d'avant (oubli-de-la-classe.js).
   Accroches : declarerUnTravailGarde (themes/themes-dossier.js, remplacant/notice-rangee.js, atelier/atelier-fiches.js,
     applis/applis-pont.js).
   Pourquoi ainsi : après un changement de classe, la page se rouvre. Les écrans, les fenêtres et la mémoire des modules repartent
     de zéro, sans qu'aucun n'ait à savoir oublier. La question vient avant le choix du dossier, pas après : l'application de
     bureau le retient dès qu'il est choisi, et ne lit plus celui d'avant. Fermée à cet instant, elle se rouvre sur le nouveau
     dossier avec les copies de l'ancien : Dossier.brancher repasse donc par ici, et rien ne se lit avant la réponse. */
import { AppliBureau, DossierBureau } from "./appli-bureau.js";
import { autreFenetreOuverte } from "./autres-fenetres.js";
import { ClesDeLaClasse, estParmi } from "./cles-du-navigateur.js";
import { Dialogue } from "./dialogues.js";
import { DroitsAcces } from "./droits-acces.js";
import { EcransProteges } from "./ecrans-proteges.js";
import { ModeRemplacant, PREFIXE_DES_CLES } from "./edition.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";
import {
  annulerLOubli,
  noterLOubli,
  oublierDeLaBase,
  oublierDuStockageLocal,
  oublierLaBaseOuPlusTard,
} from "./oubli-de-la-classe.js";
import { html } from "./page.js";
import { CopieEnBase, DossierRetenu, HorsLigne } from "./stockage-navigateur.js";
import { Dossier, resteDansLeNavigateur, Store } from "./stockage.js";

/** Que faire de ce qui attend le retour du dossier d'avant : renoncer à ce dossier, le garder pour le dossier choisi, ou l'oublier ;
 *  « rien » : rien n'attendait, la question n'a pas été posée. @typedef {"annuler"|"verser"|"oublier"|"rien"} SuiteDuTravail */
/** Les membres que ce module ajoute à Dossier (décrits un par un plus bas).
 *  @typedef {{suiteDuTravailQuiAttend: () => Promise<SuiteDuTravail>,
 *    laisserLaPlace: (dossier: DossierChoisi, suite: SuiteDuTravail) => Promise<?DossierChoisi>}} MembresDeLAutreClasse */
/** Un travail qui n'est pas dans le dossier de la classe, et que seul ce navigateur garde. nom : comme on le dit à l'enseignant ;
 *  cles : où il est (« glacis-appli: » : tout ce qui commence ainsi).
 *  @typedef {{nom: string, cles: string[]}} TravailQuiAttend */
/** Celui qu'un module garde lui-même, sans passer par les données de la classe. attend : vrai s'il en reste, et qu'il est à jour dans
 *  le navigateur. @typedef {TravailQuiAttend & {attend: () => boolean | Promise<boolean>}} TravailGarde */

/** Le temps laissé aux dernières écritures avant de choisir un dossier. Le navigateur n'ouvre sa fenêtre de choix que dans les
 *  cinq secondes qui suivent un clic. */
const DELAI_DES_ECRITURES = 3000;

/** @type {TravailGarde[]} */
const travauxGardes = [];
/** Inscrit un travail qu'un module garde lui-même. @param {TravailGarde} travail */
const declarerUnTravailGarde = travail => void travauxGardes.push(travail);

/** Les endroits où le navigateur garde une donnée de Store, et sa version de départ. @param {string} cle */
const endroitsDe = cle => [PREFIXE_DES_CLES + ":" + cle, "store:" + cle, "numero:" + cle, "depart:" + cle];
/** Les grosses données dont la base du navigateur a une copie. @returns {Promise<string[]>} */
async function copiesDeLaBase() {
  const cles = await DossierRetenu.cles().catch(() => /** @type {string[]} */ ([])),
    copies = cles.filter(cle => cle.startsWith("store:")),
    valeurs = await Promise.all(copies.map(cle => DossierRetenu.get(cle)));
  return copies.filter((_, rang) => valeurs[rang] != null).map(cle => cle.slice("store:".length));
}
/** Les données de la classe que son dossier n'a pas : ce qui s'est fait sans lui, ce qu'il a refusé, et ce qu'un premier branchement
 *  arrêté en route a laissé dans le navigateur. Les copies des réglages n'en sont pas : elles suivent le dossier.
 *  @param {string[]} copiesEnBase celles de copiesDeLaBase : lues avant, pour que rien ne s'écrive pendant qu'on regarde le reste */
function donneesQuiAttendent(copiesEnBase) {
  const debut = PREFIXE_DES_CLES + ":",
    copiesLocales = ClesDeLaClasse.locales([])
      .filter(cle => cle.startsWith(debut))
      .map(cle => cle.slice(debut.length)),
    copies = [...copiesLocales, ...copiesEnBase].filter(cle => !resteDansLeNavigateur(cle));
  return [...new Set([...HorsLigne.liste(), ...Store.aReprendre, ...Store.sansCopie, ...copies])];
}
/** Vrai si seule la mémoire a ce travail à coup sûr : son écriture n'est pas finie, ou le navigateur n'a pas pu en garder de copie.
 *  Ailleurs, la copie fait foi : la mémoire peut tenir les essais d'un remplaçant, ou une valeur par défaut. @param {string} cle */
const seulementEnMemoire = cle =>
  cle in Store.memoire && DroitsAcces.enregistrable(cle) && (Store.pasEncoreEcrite(cle) || Store.sansCopie.has(cle));
/** Le texte, écrit comme la mémoire, de ce que Glacis a lu dans un fichier ; aucun s'il est illisible. @param {string} cle */
function texteLu(cle) {
  try {
    return JSON.stringify(Store.convertir(cle, JSON.parse(Store.connus[cle])));
  } catch {
    return undefined; // jamais lu, ou abîmé : la mémoire ne vient pas de lui
  }
}
/** Vrai si la mémoire tient un travail d'ici : ni la valeur par défaut, ni ce qui vient d'être lu dans le dossier. @param {string} cle */
const travailDIci = cle =>
  !Store.lectureSeule && ![Store.departs[cle], texteLu(cle)].includes(JSON.stringify(Store.memoire[cle]));
/** Les grosses données telles que le navigateur les garde. La mémoire peut en avoir une version plus ancienne (une autre fenêtre les a
 *  changées, le dossier a été relu depuis) ou les essais d'un remplaçant : elle ne passe devant que pour ce qui vient de s'écrire ou de
 *  changer pendant cette lecture, pour ce qu'un module range lui-même (les thèmes, déjà réunis à ceux des autres fenêtres), et pour
 *  un travail d'ici dont la base ne rend plus la copie. @returns {Promise<Record<string, unknown>>} */
async function grossesDonneesGardees() {
  const avant = { ...Store.memoire },
    cles = [...Store.GROS].filter(cle => DroitsAcces.enregistrable(cle)),
    copies = await Promise.all(cles.map(cle => CopieEnBase.lire(cle).catch(() => null)));
  /** Vrai si la mémoire passe devant la copie. @param {string} cle */
  const plusRecente = cle =>
    cle in Store.memoire &&
    (cle in Store.gestionnaires ||
      !!Store.enPartance?.ecrites.has(cle) ||
      (travailDIci(cle) && (Store.memoire[cle] !== avant[cle] || DossierRetenu.illisible("store:" + cle))));
  /** @type {Record<string, unknown>} */
  const gardees = {};
  for (const [rang, cle] of cles.entries()) {
    const copie = copies[rang];
    if (plusRecente(cle)) gardees[cle] = Store.memoire[cle];
    else if (copie) gardees[cle] = Store.convertir(cle, copie.valeur);
  }
  return gardees;
}
/** Les données que la dernière question a nommées, chacune avec sa version de départ. Le dossier d'avant peut finir d'en écrire une
 *  pendant que l'enseignant lit : elle n'est pas pour autant dans le dossier choisi.
 *  @type {Map<string, {depart: string|undefined, enMemoire: boolean}>} */
const nommees = new Map();
/** Leurs versions de départ, par clé. */
const departsNommes = () =>
  Object.fromEntries([...nommees].flatMap(([cle, { depart }]) => (depart === undefined ? [] : [[cle, depart]])));
/** Retient ce que la question va nommer, tel que c'est en ce moment. @returns {Promise<TravailQuiAttend[]>} */
async function travauxANommer() {
  const donnees = donneesQuiAttendent(await copiesDeLaBase());
  nommees.clear();
  await Promise.all(
    donnees.map(async cle => {
      const connu = Store.connus[cle],
        enMemoire = seulementEnMemoire(cle);
      nommees.set(cle, { depart: (await HorsLigne.depart(cle)) ?? connu, enMemoire });
    })
  );
  return travauxQuiAttendent(donnees);
}
/** « Même classe » : ce qui attend s'annonce au dossier choisi ; il y sera réuni avec ce qu'il contient, au lieu de lui céder. */
async function annoncerCeQuiAttend() {
  for (const [cle, { depart }] of nommees)
    if (depart !== undefined) HorsLigne.garderLeDepart(cle, depart, Store.GROS.has(cle));
  for (const cle of new Set([...nommees.keys(), ...donneesQuiAttendent(await copiesDeLaBase())])) {
    if (!Store.chemin(cle)) continue;
    HorsLigne.ajouter(cle);
    if ((nommees.get(cle)?.enMemoire || seulementEnMemoire(cle)) && !(await Store.copieDeSecours(cle)))
      Store.retablir({ sansCopie: new Set([...Store.sansCopie, cle]) });
  }
}
/** Vrai s'il reste de ce travail, ou si le module n'a pas pu le dire : la question vaut mieux qu'un oubli.
 *  @param {TravailGarde} travail */
async function attendEncore(travail) {
  try {
    return await travail.attend();
  } catch (erreur) {
    JournalErreurs.rattrapee(erreur, "autre classe : " + travail.nom);
    return true;
  }
}
/** Tout ce que le navigateur garde de ces données, et les listes qui les nomment. @param {string[]} donnees */
const copiesDe = donnees => [
  ...["-horsligne", "-departs", "-copies-en-base"].map(cle => PREFIXE_DES_CLES + cle),
  ...donnees.flatMap(endroitsDe),
];
/** Même classe : ce qui a changé depuis l'annonce attend aussi le dossier choisi. @param {string[]} garder */
function avecLesDerniersChangements(garder) {
  Store.sauverAvantFermeture();
  return [...new Set([...garder, ...copiesDe(HorsLigne.liste())])];
}
/** Tout ce qui n'est pas encore dans le dossier de la classe : ces données-là, et ce que des modules gardent.
 *  @param {string[]} donnees @returns {Promise<TravailQuiAttend[]>} */
async function travauxQuiAttendent(donnees) {
  const attendent = await Promise.all(travauxGardes.map(attendEncore)),
    travaux = travauxGardes.filter((_, rang) => attendent[rang]);
  return donnees.length ? [{ nom: "des données de la classe", cles: copiesDe(donnees) }, ...travaux] : travaux;
}

/** Enregistre dans le dossier d'avant ce qui attendait de l'être. Ce qu'il refuse, ou qu'un disque trop lent n'a pas fini d'écrire,
 *  attend dans le navigateur : la question en tiendra compte. */
async function finirLesEcritures() {
  if (!Store.dir) return;
  Store.remettreEnAttente();
  await Promise.race([Store.vider().catch(() => false), new Promise(fin => setTimeout(fin, DELAI_DES_ECRITURES))]);
  Store.sauverAvantFermeture();
}

/** Le bouton pour renoncer à un dossier déjà choisi : l'application l'a retenu, il lui en faut un autre. */
const RENONCER = () => (AppliBureau.actif ? "Choisir un autre dossier" : "Annuler");
/** Pose une question ; chaque bouton porte sa réponse (data-reponse). Fermée par Échap : « annuler ».
 *  @template {string} Reponse @param {string} question un html`…` @returns {Promise<Reponse|"annuler">} */
async function demander(question) {
  const reponse = await Dialogue.ouvrir(
    question,
    (/** @type {HTMLElement} */ boiteDialogue, /** @type {(reponse: string) => void} */ fermer) => {
      for (const bouton of /** @type {NodeListOf<HTMLElement>} */ (boiteDialogue.querySelectorAll("[data-reponse]")))
        bouton.onclick = () => fermer(/** @type {string} */ (bouton.dataset.reponse));
    }
  );
  return /** @type {Reponse|"annuler"} */ (reponse || "annuler");
}
/** Demande si le dossier est celui de la même classe, quand un travail attend. Un remplaçant ne peut pas faire oublier celui de
 *  l'enseignant. @param {TravailQuiAttend[]} travaux @param {{dejaChoisi?: boolean}} [options] @returns {Promise<SuiteDuTravail>} */
async function demanderLaSuite(travaux, { dejaChoisi = false } = {}) {
  const remplacant = ModeRemplacant.actif();
  return demander(html`<h3>Le dossier que vous ${dejaChoisi ? "avez choisi" : "allez choisir"} est-il celui de la même classe ?</h3>
  <p>Ce travail n'est pas encore dans le dossier de la classe : ${travaux.map(({ nom }) => nom).join(", ")}.</p>
  <p class="small">Même classe : Glacis le garde pour le dossier choisi.${
    remplacant
      ? ""
      : " Autre classe : enregistrez d'abord ce travail dans le dossier de la première ; sinon, Glacis l'oubliera."
  }</p>
  <div class="boutonsDialogue"><button class="btn" data-reponse="annuler">${dejaChoisi ? RENONCER() : "Annuler"}</button>
  ${remplacant ? "" : html`<button class="btn" data-reponse="oublier">Autre classe : oublier ce travail</button>`}
  <button class="btn actionPrincipale" data-reponse="verser">Même classe : continuer</button></div>`);
}
/** Un dossier sans classe : dit qu'il ne remplace pas celui d'avant. @param {DossierChoisi} dossier
 *  @returns {Promise<"neuve"|"annuler">} */
const demanderUneClasseNeuve = dossier =>
  demander(html`<h3>Le dossier « ${dossier.name} » ne contient pas encore de classe</h3>
  <p>Glacis va y ouvrir une classe neuve. Pour déplacer la vôtre, copiez tout son dossier au nouvel endroit, puis choisissez la copie.</p>
  <div class="boutonsDialogue"><button class="btn" data-reponse="annuler">${RENONCER()}</button>
  <button class="btn actionPrincipale" data-reponse="neuve">Ouvrir une classe neuve</button></div>`);

/** Le dossier dont ce navigateur garde des copies, s'il le connaît. L'application, elle, a pu en retenir un autre depuis. */
const dossierDAvant = () =>
  /** @type {?DossierChoisi} */ ((AppliBureau.actif && AppliBureau.dossier()) || Dossier.handle);
/** Vrai si cette page a lu des fichiers d'une classe : ses modules en gardent quelque chose. */
const uneClasseEstLue = () => Object.keys(Store.connus).length > 0;
/** Vrai tant qu'aucun dossier n'a été relié à cet ordinateur : le premier choisi ne prend la place d'aucun autre. */
const aucunDossierAvant = () => !dossierDAvant() && !Dossier.relie();
/** Vrai si Glacis n'est ouvert que dans cette fenêtre ; sinon, le dit : l'autre écrirait encore dans la classe d'avant. */
async function aucuneAutreFenetre() {
  if (!(await autreFenetreOuverte())) return true;
  toast(
    "Glacis est aussi ouvert dans une autre fenêtre de cet ordinateur : fermez-la d'abord, puis recommencez.",
    "warn",
    9000
  );
  return false;
}
/** Vrai si une classe se trouve déjà dans ce dossier. @param {DossierChoisi} dossier */
const contientUneClasse = dossier =>
  dossier.getDirectoryHandle("reglages").then(
    () => true,
    erreur => /** @type {Error} */ (erreur).name !== "NotFoundError" // une autre panne se dira au branchement
  );
/** Retient le dossier choisi et l'oubli à faire, puis rouvre la page. Elle s'ouvre sur la classe choisie : cette promesse ne finit
 *  donc que si le navigateur ne retient rien, ou si seule cette fenêtre garde un travail qui doit suivre.
 *  @param {DossierChoisi} dossier @param {string[]} garder @param {boolean} memeClasse */
async function repartirDUnePageNeuve(dossier, garder, memeClasse) {
  const oubli = { dossier: dossier.name, garder };
  if (!noterLOubli(oubli)) {
    oublierDuStockageLocal(oubli); // un navigateur plein : ce qui s'oublie fait la place
    if (!noterLOubli(oubli)) return;
  }
  const aRetenir = AppliBureau.actif ? null : dossier, // l'application retient le sien elle-même
    oubliee = await oublierDeLaBase(garder, { dossier: aRetenir, clore: !memeClasse });
  /** Tout ce qui attend tient dans le navigateur, même changé à l'instant, et la page suivante ne l'oubliera pas. */
  const rienNeSePerd = () =>
    !Store.risqueDePerte() && noterLOubli({ dossier: dossier.name, garder: avecLesDerniersChangements(garder) });
  if (!oubliee || (memeClasse && !rienNeSePerd())) {
    annulerLOubli();
    return;
  }
  retenirLeChemin(dossier);
  Store.geler(); // sinon, avant de rouvrir la page, le navigateur pourrait demander s'il faut la quitter
  location.reload();
  await new Promise(() => {});
}
/** Dans l'application, ce navigateur ne garde plus de copies que de ce dossier. @param {DossierChoisi} dossier */
const retenirLeChemin = dossier => {
  if (dossier instanceof DossierBureau) AppliBureau.retenir(dossier.chemin);
};
/** Oublie la classe d'avant sans rouvrir la page : le navigateur ne retiendrait pas le dossier choisi, ou perdrait un travail
 *  que seule cette fenêtre a encore. Les modules, eux, gardent ce qu'ils ont en mémoire : l'appelant ne passe par ici que pour la
 *  même classe, ou quand cette page n'en a encore lu aucune. Une écriture commencée finit d'abord : le dossier changerait sous
 *  elle. D'ici à la lecture du dossier, rien ne s'écrit : la mémoire vidée passerait pour une classe vide.
 *  @param {DossierChoisi} dossier @param {string[]} garder @param {SuiteDuTravail} suite */
async function oublierSurPlace(dossier, garder, suite) {
  /** Ce qui doit rester dans le navigateur, à l'instant. */
  const aGarder = () => (suite === "verser" ? avecLesDerniersChangements(garder) : garder);
  EcransProteges.fermerLesFenetres([]); // elles montrent la classe d'avant
  await (suite === "oublier" ? oublierLaBaseOuPlusTard() : oublierDeLaBase(aGarder()));
  await Store.aSonTour(async () => {
    // en mémoire dès maintenant : un changement fait avant la lecture du dossier partirait sinon de la valeur par défaut
    const grosses = await grossesDonneesGardees(),
      attendent = aGarder(),
      /** @type {<Valeur>(parCle: Record<string, Valeur>) => Record<string, Valeur>} */
      ceQuiAttend = parCle =>
        Object.fromEntries(Object.entries(parCle).filter(([cle]) => estParmi(PREFIXE_DES_CLES + ":" + cle, attendent))),
      seulesIci = Object.fromEntries(
        Object.entries(ceQuiAttend(Store.memoire)).filter(([cle]) => seulementEnMemoire(cle))
      ),
      memoire = { ...ceQuiAttend(grosses), ...seulesIci },
      departs = ceQuiAttend({ ...Store.departs, ...Store.enPartance?.connus, ...departsNommes() });
    oublierDuStockageLocal({ dossier: dossier.name, garder: attendent });
    retenirLeChemin(dossier);
    Store.oublierCeQuiAttend();
    Store.retablir({
      dir: null,
      memoire,
      connus: {},
      departs,
      reglagesRepris: {},
      fermees: {},
      sansCopie: new Set(Object.keys(seulesIci)),
      enPartance: null,
    });
    Dossier.retablir({ donneesLues: false });
  });
}

/** Une fois le dossier choisi : une classe neuve s'il n'en contient pas ? et que faire de ce qui attend encore ?
 *  @param {DossierChoisi} dossier @param {SuiteDuTravail} suite la réponse donnée avant de choisir @returns {Promise<SuiteDuTravail>} */
async function confirmerLeDossier(dossier, suite) {
  if (!(await contientUneClasse(dossier)) && (await demanderUneClasseNeuve(dossier)) === "annuler") return "annuler";
  await finirLesEcritures(); // ce qui a changé pendant le choix du dossier
  if (suite !== "rien") return suite;
  const travaux = await travauxANommer();
  return travaux.length ? demanderLaSuite(travaux, { dejaChoisi: true }) : "rien";
}
/** Quitte la classe d'avant pour ce dossier ; ce qui attend y entre si c'est la même classe. La page se rouvre : pas de réponse.
 *  Sinon rend le dossier à brancher ici, ou aucun : quand le navigateur ne retient rien, les modules de cette page garderaient
 *  la classe d'avant ; c'est elle qui reste. @param {DossierChoisi} dossier @param {SuiteDuTravail} suite
 *  @returns {Promise<?DossierChoisi>} */
async function quitterLaClasse(dossier, suite) {
  const memeClasse = suite === "verser";
  Store.quitterCeDossier();
  try {
    if (memeClasse) await annoncerCeQuiAttend();
    const travaux = memeClasse ? await travauxQuiAttendent(donneesQuiAttendent(await copiesDeLaBase())) : [],
      garder = travaux.flatMap(({ cles }) => cles);
    await repartirDUnePageNeuve(dossier, garder, memeClasse);
    if (!memeClasse && uneClasseEstLue()) {
      toast(
        "Glacis n'a pas pu changer de dossier : ce navigateur ne retient rien en ce moment. Fermez Glacis, rouvrez-le, puis recommencez.",
        "warn",
        12000
      );
      return null;
    }
    await oublierSurPlace(dossier, garder, suite);
    return dossier;
  } finally {
    Store.resterDansCeDossier(); // sans effet une fois la classe quittée
  }
}

/** Changer de classe sans mêler les deux (membres de Dossier).
 *  @type {MembresDeLAutreClasse & ThisType<typeof Dossier>} */
const AutreClasse = {
  /** Avant de choisir un dossier : que faire de ce qui n'est pas encore dans celui d'avant ? Pas de question si rien n'attend, ou
   *  si c'est le premier dossier de cet ordinateur : tout ce qui s'est fait sans lui y entre. */
  async suiteDuTravailQuiAttend() {
    if (aucunDossierAvant()) return "rien";
    await finirLesEcritures();
    const travaux = await travauxANommer();
    return travaux.length ? demanderLaSuite(travaux) : "rien";
  },
  /** Le dossier est choisi : la classe d'avant lui laisse la place. Rend le dossier qui reste à brancher ici (le premier, ou le
   *  même qu'avant) ; aucun si l'enseignant renonce. Pour une autre classe, la page se rouvre : pas de réponse. */
  async laisserLaPlace(dossier, suite) {
    if (aucunDossierAvant() || (await dossierDAvant()?.isSameEntry(dossier))) return dossier;
    if (!(await aucuneAutreFenetre())) return null;
    const reponse = await confirmerLeDossier(dossier, suite);
    // l'application a déjà retenu ce dossier : y renoncer, c'est en choisir un autre
    if (reponse === "annuler")
      return AppliBureau.actif ? this.laisserLaPlace((await AppliBureau.choisirDossier()) ?? dossier, suite) : null;
    return (await aucuneAutreFenetre()) ? quitterLaClasse(dossier, reponse) : null; // une autre a pu s'ouvrir pendant les questions
  },
};
Dossier.declarerPartie(AutreClasse);

export { declarerUnTravailGarde, endroitsDe };
