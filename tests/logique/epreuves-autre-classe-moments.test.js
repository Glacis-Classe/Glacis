// couvre: coeur/stockage-autre-classe.js coeur/stockage-ecritures.js coeur/oubli-de-la-classe.js coeur/stockage-navigateur.js
/* Ce qui change, ou finit de s'écrire, pendant que Glacis change de dossier : devant la question, pendant que le navigateur oublie la
   classe d'avant, ou quand la page se ferme. Même classe : tout suit. Une autre : rien n'y entre. Glacis garde la première : tout s'y
   enregistre comme d'habitude. */
import { baseDuNavigateur, remplirLeNavigateur } from "./base-en-memoire.mjs";
import {
  HIER,
  PLACE,
  SECONDE,
  TROIS,
  TROP_LONGUE,
  aCote,
  attendre,
  choisirLeDossier,
  disqueLent,
  dossierParti,
  lireLaListe,
  ouvrirLaPage,
  premiereClasse,
  restesDeLaPremiere,
} from "./changer-de-classe.mjs";
import { Dossier, Store, photo, unDossier } from "./dossier-a-pannes.mjs";
import { bloc, egal } from "./verifications.mjs";
import { CopieEnBase, DossierRetenu, HorsLigne } from "../../src/coeur/stockage-navigateur.js";

const AUJOURD_HUI = "jour:2026-11-05";

bloc("ce qui change pendant la question suit aussi la même classe", async () => {
  // la seconde fois, il ne tient plus dans le navigateur non plus : seule la mémoire le garde
  const absences = Object.fromEntries(TROP_LONGUE.map(eleve => [eleve, "absent"]));
  for (const place of [undefined, PLACE]) {
    const { vraiDossier, panne } = await premiereClasse(),
      deplace = unDossier(await photo(vraiDossier));
    const { isSameEntry } = Dossier.handle;
    /** Le dossier vient d'être choisi ; celui d'avant se remplit, et la question se pose à ce moment-là. */
    Dossier.handle.isSameEntry = async autre => {
      panne.regle = ({ change }) => (change ? new DOMException("plein", "QuotaExceededError") : undefined);
      Store.set("eleves", { liste: TROIS });
      return isSameEntry.call(Dossier.handle, autre);
    };
    const { issue, questions } = await choisirLeDossier(deplace, () => {
      remplirLeNavigateur(place);
      Store.set(AUJOURD_HUI, { appel: absences });
      return "verser";
    });
    remplirLeNavigateur();
    egal([issue, questions.length], [place ? true : "rouverte", 1]);
    egal(JSON.parse((await photo(deplace))["suivi/2026-11-05.json"]).appel, absences);
  }
});

/** La base du navigateur oublie la classe d'avant ; à ce moment-là, ceci arrive. @param {() => unknown} pendant
 *  @param {() => Promise<unknown>} geste */
async function pendantLOubli(pendant, geste) {
  const { effacer } = DossierRetenu;
  /** Commence à oublier, laisse arriver le reste, puis rend la réponse de la base. */
  DossierRetenu.effacer = async (...quoi) => {
    Object.assign(DossierRetenu, { effacer });
    const faite = effacer.apply(DossierRetenu, quoi);
    await pendant();
    return faite;
  };
  return geste();
}
/** Le navigateur ne retient pas le dossier choisi ; pendant qu'il répond, ceci arrive. @param {() => unknown} pendant
 *  @param {() => Promise<unknown>} geste */
async function pendantLeRefus(pendant, geste) {
  const { effacer } = DossierRetenu;
  DossierRetenu.effacer = async () => {
    await pendant();
    return false;
  };
  await geste();
  Object.assign(DossierRetenu, { effacer });
}
/** La base du navigateur refuse une fois d'oublier la classe d'avant : la page ne se rouvre pas. @param {() => Promise<unknown>} geste */
async function laBaseRefuseDOublier(geste) {
  const { effacer } = DossierRetenu;
  DossierRetenu.effacer = async () => {
    Object.assign(DossierRetenu, { effacer });
    return false;
  };
  return geste();
}
/** La liste, telle que l'attend le dossier choisi quand deux changements se sont suivis. */
const DEUX_CHANGEMENTS = { liste: TROIS, niveaux: ["CP", "CE1"] };
const changerLesNiveaux = () => Store.set("eleves", { ...Store.get("eleves"), niveaux: DEUX_CHANGEMENTS.niveaux });

bloc("même classe : la même liste change encore pendant la question, puis la page se ferme : tout suit", async () => {
  const { vraiDossier, panne, finir } = await disqueLent(),
    deplace = unDossier({ ...(await photo(vraiDossier)), "reglages/eleves.json": { liste: ["Alice", "Bruno"] } });
  const { issue } = await choisirLeDossier(deplace, async () => {
    changerLesNiveaux();
    Store.vider();
    panne.regle = ({ geste }) => (geste === "remplir" ? new Promise(() => {}) : undefined);
    finir();
    await new Promise(suite => attendre(suite, 20)); // le premier changement est écrit ; le second n'aura pas le temps
    return "verser";
  });
  egal([issue, JSON.parse((await photo(deplace))["reglages/eleves.json"])], ["rouverte", DEUX_CHANGEMENTS]);
  egal(aCote(await photo(deplace)), []);
});

bloc("même classe : ce qui change pendant que Glacis change de dossier suit aussi", async () => {
  const absences = { appel: { Alice: "retard", Bruno: "absent" } },
    changer = () => Store.set(HIER, absences);
  for (const { place, parti, pendant, issue } of [
    { parti: true, pendant: changer, issue: "rouverte" },
    { pendant: changer, issue: "rouverte" },
    { place: PLACE, parti: true, pendant: changer, issue: true },
    { place: PLACE, pendant: changer, issue: true },
    { place: 30, pendant: changer, issue: true }, // seule la mémoire peut le garder
    { place: PLACE, pendant: () => (changer(), Store.vider()), issue: true }, // déjà écrit dans le dossier d'avant
    { place: 50, pendant: () => (changer(), Store.vider()), issue: true }, // il tient, pas sa version de départ
    { place: 30, pendant: () => (changer(), Store.vider()), issue: true },
  ]) {
    const { vraiDossier, panne } = await premiereClasse(),
      deplace = unDossier(await photo(vraiDossier));
    if (parti) dossierParti();
    panne.regle = ({ change, chemin }) =>
      change && chemin === "reglages/eleves.json" ? new DOMException("plein", "QuotaExceededError") : undefined;
    remplirLeNavigateur(place);
    Store.set("eleves", { liste: place ? TROP_LONGUE : TROIS });
    const choisi = await pendantLOubli(pendant, () => choisirLeDossier(deplace, "verser"));
    remplirLeNavigateur();
    egal([choisi.issue, JSON.parse((await photo(deplace))["suivi/2026-11-04.json"])], [issue, absences], String(place));
    egal(aCote(await photo(deplace)), []);
  }
});

bloc("la classe d'avant reste : ce qui change pendant que Glacis essaie s'enregistre comme d'habitude", async () => {
  const { vraiDossier } = await premiereClasse();
  await pendantLeRefus(
    () => Store.set("eleves", { liste: TROIS }),
    () => choisirLeDossier(unDossier(SECONDE))
  );
  egal([await Store.vider(), await lireLaListe(vraiDossier)], [true, TROIS]);
});

bloc(
  "la classe d'avant reste : une écriture finie entre-temps n'attend plus, un autre poste peut la changer",
  async () => {
    const { vraiDossier, finir } = await disqueLent();
    Store.aReprendre.add("eleves"); // une première fois, elle avait échoué
    await pendantLeRefus(
      async () => {
        finir();
        await Store.file;
      },
      () => choisirLeDossier(unDossier(SECONDE), "oublier")
    );
    egal([HorsLigne.liste(), [...Store.aReprendre], Store.enPartance], [[], [], null]);
    egal(Store.connus.eleves, (await photo(vraiDossier))["reglages/eleves.json"], "la version que Glacis lui connaît");
    vraiDossier.poser("reglages/eleves.json", JSON.stringify({ liste: [...TROIS, "Denis"] }));
    await ouvrirLaPage();
    egal([Store.get("eleves").liste, aCote(await photo(vraiDossier))], [[...TROIS, "Denis"], []]);
  }
);

bloc("la classe d'avant reste : une écriture qui vient d'échouer se refait plus tard", async () => {
  const { vraiDossier, panne, finir } = await disqueLent();
  await pendantLeRefus(
    async () => {
      finir();
      await Store.file; // un premier changement passe, le suivant est refusé
      panne.regle = ({ change }) => (change ? new DOMException("occupé", "NoModificationAllowedError") : undefined);
      changerLesNiveaux();
      await Store.vider();
    },
    () => choisirLeDossier(unDossier(SECONDE), "oublier")
  );
  egal([[...Store.aReprendre], HorsLigne.liste(), !!Store.reprise], [["eleves"], ["eleves"], true]);
  panne.regle = null;
  Store.remettreEnAttente();
  await Store.vider();
  egal(JSON.parse((await photo(vraiDossier))["reglages/eleves.json"]), DEUX_CHANGEMENTS);
});

bloc("une autre classe : ce que la page écrit encore en se fermant n'y entre pas", async () => {
  const { panne } = await premiereClasse({
      "reglages/eleves.json": { liste: TROIS },
      "atelier/fiches.json": { fiches: [] },
    }),
    seconde = unDossier({ "reglages/eleves.json": { liste: ["Zohra"] } });
  let finir;
  const lenteur = new Promise(fin => (finir = fin));
  panne.regle = ({ geste, chemin }) => (geste === "remplir" && chemin === "atelier/fiches.json" ? lenteur : undefined);
  remplirLeNavigateur(PLACE); // la fiche n'y tient pas : la base la garde
  Store.set("atelier", { fiches: TROP_LONGUE.map(eleve => eleve + " de la premiere") });
  const { issue } = await pendantLOubli(
    async () => {
      DossierRetenu.set("store:sons", { liste: ["son de la premiere"] });
      finir();
      await Store.file;
    },
    () => choisirLeDossier(seconde, "oublier")
  );
  remplirLeNavigateur();
  egal([issue, await restesDeLaPremiere(seconde)], ["rouverte", []]);
});

bloc(
  "même classe, un navigateur presque plein : un changement du dernier moment qui n'y tient pas entre quand même",
  async () => {
    const absences = { appel: { Alice: "retard" } },
      trop = { appel: Object.fromEntries(TROP_LONGUE.map(eleve => [eleve, "absent"])) };
    for (const { place, donnee } of [
      { place: 220, donnee: absences }, // il tient, mais pas la liste de tout ce que la page suivante doit garder
      { place: PLACE, donnee: trop }, // elle tient, mais pas lui
    ]) {
      const { vraiDossier } = await premiereClasse(),
        deplace = unDossier(await photo(vraiDossier));
      dossierParti();
      remplirLeNavigateur(place);
      Store.set("eleves", { liste: TROIS });
      const { issue } = await pendantLOubli(
        () => Store.set(HIER, donnee),
        () => choisirLeDossier(deplace, "verser")
      );
      remplirLeNavigateur();
      const fichiers = await photo(deplace);
      egal([issue, await lireLaListe(deplace)], [true, TROIS]);
      egal([JSON.parse(fichiers["suivi/2026-11-04.json"]), aCote(fichiers)], [donnee, []]);
    }
  }
);

bloc(
  "même classe : une fiche changée au dernier moment, que seule la base du navigateur peut garder, entre aussi",
  async () => {
    const fiches = TROP_LONGUE.map(eleve => "fiche de " + eleve);
    for (const { liste, issue } of [
      { liste: TROIS, issue: "rouverte" },
      { liste: TROP_LONGUE, issue: true }, // la page ne se rouvre pas : seule cette fenêtre garde la liste
    ]) {
      const { vraiDossier, panne } = await premiereClasse(),
        deplace = unDossier(await photo(vraiDossier));
      panne.regle = ({ change, chemin }) =>
        change && chemin === "reglages/eleves.json" ? new DOMException("plein", "QuotaExceededError") : undefined;
      remplirLeNavigateur(PLACE);
      Store.set("eleves", { liste });
      const choisi = await pendantLOubli(
        () => (Store.set("atelier", { fiches }), Store.vider()),
        () => choisirLeDossier(deplace, "verser")
      );
      remplirLeNavigateur();
      egal([choisi.issue, await lireLaListe(deplace)], [issue, liste]);
      egal(JSON.parse((await photo(deplace))["atelier/fiches.json"]).fiches, fiches);
    }
  }
);

bloc("une écriture finit juste avant la question : nommée, elle suit la même classe", async () => {
  const { vraiDossier, finir } = await disqueLent(),
    deplace = unDossier({ ...(await photo(vraiDossier)), "reglages/eleves.json": { liste: ["Alice", "Bruno"] } }),
    { depart } = HorsLigne;
  /** Glacis cherche la version de départ ; l'écriture finit à cet instant. */
  HorsLigne.depart = async cle => {
    finir();
    await Store.file;
    return depart.call(HorsLigne, cle);
  };
  const { issue, questions } = await choisirLeDossier(deplace, "verser");
  Object.assign(HorsLigne, { depart });
  egal([issue, questions.length, await lireLaListe(deplace)], ["rouverte", 1, TROIS]);
  egal(aCote(await photo(deplace)), []);
});

/** Une fiche de plus, faite sans le dossier : la base du navigateur la garde ; ce que cette fenêtre a en mémoire, lui, dépend. */
const FICHE_DE_PLUS = {
  /** Faite ici. */
  async ici() {
    Store.set("atelier", { ...Store.get("atelier"), fiches: ["une", "deux"] });
  },
  /** Faite ici ; puis la base ne se lit plus : seule la mémoire peut la rendre. */
  async "base illisible"() {
    await FICHE_DE_PLUS.ici();
    await new Promise(suite => attendre(suite, 5));
    baseDuNavigateur.panne = "illisible";
  },
  /** Faite ici, et pas encore redemandée ; un écran la demande pendant que Glacis relit ce que garde le navigateur. */
  async "demandée pendant la lecture"() {
    await FICHE_DE_PLUS.ici();
    const { atelier: _atelier, ...memoire } = Store.memoire,
      { lire } = CopieEnBase;
    Store.retablir({ memoire });
    /** Commence à lire ; l'écran demande la fiche avant la réponse. */
    CopieEnBase.lire = async cle => {
      Object.assign(CopieEnBase, { lire });
      const copie = lire.call(CopieEnBase, cle);
      egal(Store.get("atelier").fiches, []);
      return copie;
    };
  },
  /** Faite dans une autre fenêtre, fermée depuis : la mémoire a la liste d'avant. */
  async "une autre fenêtre"() {
    HorsLigne.ajouter("atelier");
    HorsLigne.garderLeDepart("atelier", JSON.stringify(Store.get("atelier")), true);
    await CopieEnBase.garder("atelier", { ...Store.get("atelier"), fiches: ["une", "deux"] });
  },
  /** Faite ici, puis le dossier est revenu en lecture seule : la mémoire a le fichier. */
  async "lecture seule"({ vraiDossier, dossier }) {
    await FICHE_DE_PLUS.ici();
    await Store.ecrire("reglages/format.json", JSON.stringify({ formatVersion: 99 }), vraiDossier);
    await Dossier.brancher(dossier);
    egal([!!Store.lectureSeule, Store.get("atelier").fiches], [true, ["une"]]);
  },
};
bloc("même classe, sans rouvrir la page : une fiche changée avant la lecture du dossier garde les autres", async () => {
  for (const [cas, faire] of Object.entries(FICHE_DE_PLUS)) {
    const classe = await premiereClasse({
        "reglages/eleves.json": { liste: TROIS },
        "atelier/fiches.json": { fiches: ["une"], modeles: ["carré"] },
      }),
      deplace = unDossier(await photo(classe.vraiDossier)),
      { retenir } = DossierRetenu;
    dossierParti();
    await faire(classe);
    await new Promise(suite => attendre(suite, 5)); // la base du navigateur la garde
    /** La première classe vient d'être oubliée, le dossier choisi n'est pas encore lu. */
    DossierRetenu.retenir = (...choisi) => {
      Store.set("atelier", { ...Store.get("atelier"), modeles: ["rond"] });
      return retenir.apply(DossierRetenu, choisi);
    };
    const { issue } = await laBaseRefuseDOublier(() => choisirLeDossier(deplace, "verser"));
    Object.assign(DossierRetenu, { retenir });
    baseDuNavigateur.panne = null;
    const recu = JSON.parse((await photo(deplace))["atelier/fiches.json"]);
    egal([issue, recu], [true, { fiches: ["une", "deux"], modeles: ["rond"] }], cas);
  }
});
