// couvre: coeur/stockage-reunion.js coeur/stockage-postes.js coeur/stockage-ecritures.js
/* Deux postes ouverts sur le même dossier, qui travaillent dans la même minute : chacun a sa mémoire, change des journées
   et des fiches, enregistre et relit ce que l'autre a écrit, dans n'importe quel ordre. À la fin, rien de ce qui a été tapé
   n'a disparu : c'est dans le fichier, dans une copie « ….conflit-… » que Glacis a annoncée, ou remplacé par quelqu'un qui
   l'avait sous les yeux.
   Les deux postes se partagent le même Store : quand l'un prend la main, sa mémoire et son navigateur sont remis en place.
   Un poste enregistre donc toujours d'un seul tenant ; l'instant entre la relecture et l'écriture n'est pas éprouvé ici. */
import { Store, fichiersDuDossier, messages, relierUnDossier } from "./dossier-en-memoire.mjs";
import { allumerGlacis, eteindreGlacis, photo, unDossier } from "./dossier-a-pannes.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Application } from "../../src/coeur/application.js";
import { Crochets } from "../../src/coeur/crochets.js";
import { HorsLigne } from "../../src/coeur/stockage-navigateur.js";
import { Dossier } from "../../src/coeur/stockage.js";
import "../../src/journee/edt-modele.js";
import "../../src/preparer/fiches-preparation.js";
// chaque propriétaire déclare sa donnée en se chargeant
import "../../src/atelier/atelier.js";
import "../../src/atelier/atelier-fiches.js";
import "../../src/calendrier/calendrier.js";
import "../../src/eleves/metiers.js";
import "../../src/entete/rappels.js";
import "../../src/tableaux/fluence.js";
import { ENTREES_INDEPENDANTES, reunirSections } from "../../src/coeur/stockage-reunion.js";

const ENSEMBLES = ["attente", "enCours", "alertees", "aReprendre", "sansCopie"],
  OBJETS = ["memoire", "connus", "departs"],
  LISTES = ["conflits", "reunions"];

/** Un des deux postes : ce que sa mémoire et son navigateur gardent pendant que l'autre travaille. */
class Poste {
  /** @param {string} nom */
  constructor(nom) {
    this.nom = nom;
    this.navigateur = [["glacis-poste-id", nom]];
    this.etat = Object.fromEntries([
      ...ENSEMBLES.map(champ => [champ, new Set()]),
      ...OBJETS.map(champ => [champ, {}]),
      ...LISTES.map(champ => [champ, []]),
    ]);
  }
  /** Ce poste prend la main, fait un travail, puis la rend. @template Rendu @param {() => Promise<Rendu>|Rendu} travail */
  async faire(travail) {
    Store.retablir(this.etat);
    localStorage.clear();
    for (const [cle, valeur] of this.navigateur) localStorage.setItem(cle, valeur);
    const rendu = await travail();
    clearTimeout(Store.minuterie);
    this.etat = Object.fromEntries([...ENSEMBLES, ...OBJETS, ...LISTES].map(champ => [champ, Store[champ]]));
    this.navigateur = Object.entries(localStorage);
    return rendu;
  }
  enregistrer = () => this.faire(() => Store.vider());
  relire = () => this.faire(() => Store.relireModifiees());
}

/** Un dossier et deux postes qui l'ont lu. @param {Record<string, unknown>} fichiers @param {string[]} cles */
async function deuxPostes(fichiers, cles) {
  relierUnDossier(fichiers);
  Dossier.autres = [];
  const postes = [new Poste("école"), new Poste("maison")];
  for (const poste of postes) await poste.faire(() => Promise.all(cles.map(cle => Store.lireCle(cle))));
  return postes;
}

/** Un tirage au hasard qu'on peut rejouer (même graine, même suite). @param {number} graine */
function hasard(graine) {
  let etat = graine;
  /** Un entier entre 0 et la borne, exclue. */
  return borne => {
    etat = (etat * 48271) % 2147483647;
    return etat % borne;
  };
}

const JOURS = ["2026-11-02", "2026-11-03", "2026-11-05", "2026-11-06"];
/** Première forme de données que des postes changent ensemble : des journées par date, celles du cahier journal. */
const CAHIER = {
  chemin: "cahier-journal/journees.json",
  depart: { jours: { "2026-11-02": { plan: "lundi" }, "2026-11-03": { plan: "mardi" } }, imports: {}, bilans: {} },
  noms: cahier => Object.keys(cahier.jours),
  neufs: () => JOURS,
  texte: (cahier, jour) => cahier.jours[jour]?.plan,
  ecrire: (cahier, jour, plan) => ({ ...cahier, jours: { ...cahier.jours, [jour]: { plan } } }),
  retirer: (cahier, jour) => ({
    ...cahier,
    jours: Object.fromEntries(Object.entries(cahier.jours).filter(([date]) => date !== jour)),
  }),
};
/** Seconde forme : une liste d'entrées par identifiant, les fiches de préparation. Une fiche neuve prend la tête. */
const FICHES = {
  chemin: "preparer/fiches-de-preparation.json",
  depart: { fiches: [1, 2, 3].map(rang => ({ id: "f" + rang, titre: "fiche " + rang })) },
  noms: ({ fiches }) => fiches.map(fiche => fiche.id),
  neufs: marque => ["neuve-" + marque],
  texte: ({ fiches }, id) => fiches.find(fiche => fiche.id === id)?.titre,
  /** Change le titre d'une fiche, ou ajoute la fiche. */
  ecrire: ({ fiches }, id, titre) => ({
    fiches: fiches.some(fiche => fiche.id === id)
      ? fiches.map(fiche => (fiche.id === id ? { id, titre } : fiche))
      : [{ id, titre }, ...fiches],
  }),
  retirer: ({ fiches }, id) => ({ fiches: fiches.filter(fiche => fiche.id !== id) }),
};
/** Les deux formes, par donnée. */
const FORMES = new Map([
  ["cj", CAHIER],
  ["fiches", FICHES],
]);

/** Une séance au hasard : des changements marqués, des enregistrements, des relectures, sur deux postes. Rend ce qui aurait
 *  dû rester, et les effacements.
 *  @param {string} cle @param {number} graine */
async function seanceAuHasard(cle, graine) {
  const tirer = hasard(graine),
    forme = FORMES.get(cle),
    postes = await deuxPostes({ [forme.chemin]: forme.depart }, [cle]),
    vivants = new Set(forme.noms(forme.depart).map(nom => forme.texte(forme.depart, nom))),
    effaces = [];
  let marque = 0;
  /** Un geste de l'enseignant : ce qu'il remplace ou efface, il l'avait sous les yeux. */
  const geste = () => {
    const donnee = Store.get(cle),
      presents = forme.noms(donnee),
      effacer = presents.length > 1 && tirer(5) === 0,
      choix = effacer ? presents : [...presents, ...forme.neufs(++marque)],
      nom = choix[tirer(choix.length)],
      avant = forme.texte(donnee, nom);
    vivants.delete(avant);
    if (effacer) {
      effaces.push(avant);
      return Store.set(cle, forme.retirer(donnee, nom));
    }
    const texte = `changement ${++marque}`;
    vivants.add(texte);
    Store.set(cle, forme.ecrire(donnee, nom, texte));
  };
  for (let pas = 0; pas < 24; pas++) {
    const poste = postes[tirer(2)];
    await [() => poste.faire(geste), () => poste.faire(geste), poste.enregistrer, poste.relire][tirer(4)]();
  }
  // la minute se termine : chacun enregistre ce qui attend, puis relit
  for (const poste of [...postes, ...postes]) await poste.enregistrer();
  for (const poste of postes) await poste.relire();
  return { forme, postes, vivants, effaces };
}

for (const cle of FORMES.keys())
  bloc(`deux postes au hasard, ${cle} : rien de tapé ne disparaît, les deux finissent d'accord`, async () => {
    for (let graine = 1; graine <= 150; graine++) {
      const { forme, postes, vivants, effaces } = await seanceAuHasard(cle, graine),
        quand = `${cle}, tirage ${graine}`;
      const fichier = JSON.parse(await Store.lire(forme.chemin)),
        [ecole, maison] = postes.map(poste => poste.etat.memoire[cle]);
      egal(ecole, fichier, "l'école voit le fichier, " + quand);
      egal(maison, fichier, "la maison aussi, " + quand);
      const chemins = (await fichiersDuDossier()).filter(chemin => chemin.startsWith(forme.chemin + ".conflit-")),
        copies = await Promise.all(chemins.map(chemin => Store.lire(chemin))),
        presents = forme.noms(fichier).map(nom => forme.texte(fichier, nom));
      for (const texte of vivants)
        vrai(
          presents.includes(texte) || copies.some(copie => copie.includes(`"${texte}"`)),
          `« ${texte} » perdu, ${quand}`
        );
      const annonces = postes.flatMap(poste => poste.etat.conflits.map(({ copie }) => copie));
      egal(annonces.sort(), chemins, "chaque copie a été annoncée, " + quand);
      if (!chemins.length)
        for (const texte of effaces) vrai(!presents.includes(texte), `« ${texte} » effacé, puis revenu, ${quand}`);
    }
  });

/** Les sections réunies entrée par entrée : [donnée, section]. */
const SECTIONS = [...ENTREES_INDEPENDANTES].flatMap(([cle, sections]) => sections.map(section => [cle, section]));
/** Une section de deux entrées, sous la forme qu'elle a dans son fichier. @param {string} cle @param {string} section */
const deuxEntrees = (cle, section, [premiere, seconde]) =>
  ["fiches", "mesures", "liste", "tableauPages", "rituelSeances"].includes(section)
    ? [
        { id: "un", texte: premiere },
        { id: "deux", texte: seconde },
      ]
    : { "2026-11-02": [premiere], "2026-11-03": [seconde] };

/** Les données où le travail d'un autre poste vient d'arriver : la clé, et ce qu'elle contenait avant. */
const repris = [];
Crochets.sur("dossier:repris", (cle, avant) => repris.push({ cle, avant }));

bloc("chaque donnée faite d'entrées : deux entrées changées sur deux postes se réunissent sans conflit", async () => {
  for (const [cle, section] of SECTIONS) {
    const quand = `${cle}, ${section}`,
      chemin = Store.chemin(cle),
      version = textes => ({ [section]: deuxEntrees(cle, section, textes) });
    const [ecole, maison] = await deuxPostes({ [chemin]: version(["lundi", "mardi"]) }, [cle]);
    await ecole.faire(() => Store.set(cle, { ...Store.get(cle), ...version(["lundi école", "mardi"]) }));
    await maison.faire(() => Store.set(cle, { ...Store.get(cle), ...version(["lundi", "mardi maison"]) }));
    await ecole.enregistrer();
    repris.length = 0;
    await maison.enregistrer();
    egal(
      repris.map(({ cle: reprise, avant }) => [reprise, avant[section]]),
      [[cle, version(["lundi", "mardi maison"])[section]]],
      "les écrans de la maison le savent, " + quand
    );
    await ecole.relire();
    const attendu = version(["lundi école", "mardi maison"])[section];
    egal(JSON.parse(await Store.lire(chemin))[section], attendu, quand);
    egal(ecole.etat.memoire[cle][section], attendu, "vu à l'école, " + quand);
    egal([...ecole.etat.conflits, ...maison.etat.conflits], [], "aucun conflit, " + quand);
  }
});

bloc("la même journée changée des deux côtés : les deux versions entières sont gardées, et c'est dit", async () => {
  const chemin = CAHIER.chemin,
    [ecole, maison] = await deuxPostes({ [chemin]: CAHIER.depart }, ["cj"]),
    changer = (poste, jour, plan) => poste.faire(() => Store.set("cj", CAHIER.ecrire(Store.get("cj"), jour, plan)));
  await changer(ecole, "2026-11-02", "lundi, école");
  await changer(maison, "2026-11-02", "lundi, maison");
  await changer(maison, "2026-11-05", "jeudi, maison");
  await ecole.enregistrer();
  let redessine = 0;
  Application.declarer({ rafraichir: () => void redessine++ });
  await maison.enregistrer();
  Application.declarer({ rafraichir: () => {} });
  egal(redessine, 1, "l'écran de la maison montre la version de l'école");
  const [{ copie }] = maison.etat.conflits,
    aCote = JSON.parse(await Store.lire(copie)),
    fichier = JSON.parse(await Store.lire(chemin));
  egal(fichier.jours["2026-11-02"].plan, "lundi, école", "le fichier garde la version de l'école");
  egal(fichier.jours["2026-11-05"], undefined, "sans y mêler une partie de celle de la maison");
  egal([aCote.jours["2026-11-02"].plan, aCote.jours["2026-11-05"].plan], ["lundi, maison", "jeudi, maison"], "à côté");
  vrai(
    messages.some(texte => texte.includes("gardées à côté")),
    "dit : " + messages
  );
});

/** Le cahier journal après un travail fait à la maison sans le dossier, pendant que l'école changeait le fichier.
 *  @param {Record<string, string>} ecole @param {Record<string, string>} maison jour → plan */
async function retourDuDossier(ecole, maison) {
  const { depart, chemin, ecrire } = CAHIER,
    changer = jours => Object.entries(jours).reduce((cahier, [jour, plan]) => ecrire(cahier, jour, plan), depart),
    dossier = unDossier({ [chemin]: changer(ecole) });
  eteindreGlacis();
  localStorage.clear();
  localStorage.setItem("glacis:cj", JSON.stringify(changer(maison)));
  HorsLigne.ajouter("cj");
  HorsLigne.garderLeDepart("cj", JSON.stringify(depart), false);
  egal(await allumerGlacis(dossier), undefined, "le dossier s'ouvre");
  const fichiers = await photo(dossier);
  return {
    plans: Object.fromEntries(
      Object.entries(JSON.parse(fichiers[chemin]).jours).map(([jour, { plan }]) => [jour, plan])
    ),
    copies: Object.keys(fichiers)
      .filter(nom => nom.includes(".conflit-"))
      .map(nom => fichiers[nom]),
  };
}

bloc("travail fait sans le dossier : à son retour, les journées des deux côtés sont réunies", async () => {
  const autres = await retourDuDossier(
    { "2026-11-02": "lundi, école" },
    { "2026-11-03": "mardi, maison", "2026-11-05": "jeudi, maison" }
  );
  egal(
    autres.plans,
    { "2026-11-02": "lundi, école", "2026-11-03": "mardi, maison", "2026-11-05": "jeudi, maison" },
    "des journées différentes"
  );
  egal(autres.copies, [], "aucune copie à côté");
  const memes = await retourDuDossier(
    { "2026-11-02": "lundi, école", "2026-11-03": "mardi, école" },
    { "2026-11-03": "mardi, maison" }
  );
  egal(memes.plans, { "2026-11-02": "lundi, école", "2026-11-03": "mardi, maison" }, "le même mardi : celui d'ici");
  vrai(memes.copies.length === 1 && memes.copies[0].includes("mardi, école"), "l'autre mardi est gardé à côté");
});

/** Réunit trois listes de fiches écrites « a b c » (identifiants) ou « a=texte ». @param {string[]} versions */
function reunirDesFiches(...versions) {
  const [depart, ici, ailleurs] = versions.map(version => ({
    fiches: version
      .split(" ")
      .filter(Boolean)
      .map(mot => mot.split("="))
      .map(([id, titre = id]) => ({ id, titre })),
  }));
  const { donnee, opposees } = reunirSections("fiches", depart, ici, ailleurs);
  return [donnee.fiches.map(({ id, titre }) => (titre === id ? id : `${id}=${titre}`)).join(" "), opposees];
}

bloc("listes : ajouts, effacements et ordre", () => {
  const CAS = [
    ["a b c", "neuve a b c", "a b c autre", "neuve a b c autre", "deux ajouts, chacun à sa place"],
    ["a b c", "x a b c", "y a b c", "x y a b c", "deux ajouts en tête"],
    ["a b c", "a c", "a b c=C", "a c=C", "un effacement ici, un changement là-bas"],
    ["a b c", "a b=B c", "c a b", "c a b=B", "un changement ici, un rangement là-bas"],
    ["a b c", "c b a", "a b neuve c", "c b neuve a", "rangé ici ; l'ajout de là-bas suit sa voisine"],
    ["a b c", "", "a b c", "", "tout effacé d'un seul côté"],
    ["", "a", "b", "a b", "rien au départ"],
  ];
  for (const [depart, ici, ailleurs, attendu, quoi] of CAS)
    egal(reunirDesFiches(depart, ici, ailleurs), [attendu, []], quoi);
});

bloc("listes : ce qui est opposé garde les deux versions", () => {
  egal(reunirDesFiches("a b", "a=ici b", "a=là b=B"), ["a=ici b=B", ["fiches, a"]], "la même fiche");
  egal(reunirDesFiches("a b", "b", "a=là b"), ["a=là b", ["fiches, a"]], "effacée ici, changée là-bas : elle reste");
  egal(reunirDesFiches("a b", "a=ici b", "b"), ["a=ici b", ["fiches, a"]], "changée ici, effacée là-bas : elle reste");
  egal(reunirDesFiches("a b c", "b a c", "a c b"), ["b a c", ["fiches"]], "rangées autrement des deux côtés");
  egal(reunirDesFiches("a b", "a a b", "a b=B"), ["a a b", ["fiches"]], "deux fiches au même identifiant");
});

bloc("Glacis ouvert sur un autre poste : dit au branchement ; fermé depuis dix minutes : rien", async () => {
  for (const [minutes, dit] of [
    [1, true],
    [10, false],
  ]) {
    const maj = new Date(Date.now() - minutes * 60000).toISOString();
    localStorage.clear();
    await allumerGlacis(unDossier({ "reglages/postes/p-ecole.json": { poste: "PC de l'école", id: "p-ecole", maj } }));
    egal(
      messages.some(texte => texte.includes("PC de l'école")),
      dit,
      `vu il y a ${minutes} min : ${messages}`
    );
  }
});

bloc("une section d'une forme inattendue d'un côté : opposée, et la réunion n'échoue pas", () => {
  for (const inattendue of [null, "texte", ["liste"]]) {
    const depart = { jours: { "2026-11-05": ["lecture"] }, bilans: {} },
      ici = { jours: { "2026-11-05": ["calcul"] }, bilans: {} },
      ailleurs = { jours: inattendue, bilans: { "2026-11-05": "calme" } };
    const { donnee, opposees } = reunirSections("cj", depart, ici, ailleurs);
    egal([donnee, opposees], [{ ...ici, bilans: ailleurs.bilans }, ["jours"]], JSON.stringify(inattendue));
  }
});
