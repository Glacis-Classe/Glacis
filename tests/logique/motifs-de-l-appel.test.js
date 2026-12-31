// couvre: eleves/motifs-de-l-appel.js eleves/motifs-medicaux-retires.js eleves/appel.js eleves/appel-vues.js eleves/fichiers-du-dossier.js
/* « Maladie » et « Rendez-vous médical » deviennent « Motif donné » dans tous les jours enregistrés, passés et à venir ;
   l'absence reste motivée, la note de l'enseignant n'est pas touchée. Le dossier est en mémoire. Prénoms fictifs. */
import { bloc, egal, vrai } from "./verifications.mjs";
import { lireFichier, poserFichier, refuserEcriture, relierUnDossier, Store } from "./dossier-en-memoire.mjs";
import { DossierMemoire } from "../../src/accompagnement/dossier-en-memoire.js";
import { marquerDemarre } from "../../src/coeur/application.js";
import { Crochets } from "../../src/coeur/crochets.js";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { ModeRemplacant } from "../../src/coeur/edition.js";
import { Prefs } from "../../src/coeur/preferences.js";
import { Appel, appelDe } from "../../src/eleves/appel.js";
import "../../src/eleves/appel-historique.js"; // ajoute motivee à Appel
import { MOTIFS_D_ABSENCE } from "../../src/eleves/motifs-de-l-appel.js";
import "../../src/eleves/motifs-medicaux-retires.js";

/** Un jour où Alice est absente avec ce motif, et Bruno en retard. */
const unJour = (date, absence) => ({
  date,
  absents: ["Alice"],
  appel: {
    matin: { absents: ["Alice"], valide: "08:40" },
    apm: null,
    retards: { matin: ["Bruno"], apm: [] },
    motifs: { Alice: absence, Bruno: { motif: "Raison familiale" } },
  },
  bilan: "Bonne journée.",
});
const PASSE = "suivi/2026-09-14.json",
  A_VENIR = "suivi/2026-12-03.json",
  SANS_SANTE = "suivi/2026-10-05.json";
/** Une classe avec un jour passé, un jour à venir et un jour sans motif de santé. */
const classe = () => ({
  [PASSE]: unJour("2026-09-14", { motif: "Maladie", note: "mot reçu" }),
  [A_VENIR]: unJour("2026-12-03", { motif: "Rendez-vous médical" }),
  [SANS_SANTE]: unJour("2026-10-05", { motif: "Sans nouvelles" }),
});
/** Attend la fin de ce qu'un crochet a lancé : la revue des jours n'est pas retenue par le branchement. */
const attendre = condition =>
  new Promise((fini, echec) => {
    let restants = 200;
    /** Regarde, puis attend cinq millisecondes avant de regarder encore. */
    const regarder = async () => {
      if (await condition()) return fini();
      if (!restants--) return echec(new Error("rien n'a changé"));
      setTimeout(regarder, 5);
    };
    regarder();
  });
const motifDAlice = async chemin => (await lireFichier(chemin)).appel.motifs.Alice.motif;
const dossierRevu = () => !!Prefs.lire().motifsSansSante;

bloc("motifs proposés : aucun ne parle de santé, « Motif donné » compte comme motivée", () => {
  egal(
    MOTIFS_D_ABSENCE.filter(motif => /malad|médic|santé/i.test(motif)),
    []
  );
  vrai(MOTIFS_D_ABSENCE.includes("Motif donné"));
  vrai(Appel.motivee("Motif donné"), "l'absence reste motivée");
});
bloc("un ancien motif n'est jamais montré, même avant que son fichier soit réécrit", () => {
  const { motifs } = appelDe(unJour("2026-09-14", { motif: "Maladie", note: "mot reçu" }));
  egal(motifs, { Alice: { motif: "Motif donné", note: "mot reçu" }, Bruno: { motif: "Raison familiale" } });
});
bloc("au branchement, tous les jours du dossier changent, passés et à venir ; le reste du jour est gardé", async () => {
  relierUnDossier(classe());
  const avant = await Store.lire(SANS_SANTE);
  Crochets.annoncer("dossier:branche");
  await attendre(dossierRevu);
  egal(await lireFichier(PASSE), unJour("2026-09-14", { motif: "Motif donné", note: "mot reçu" }));
  egal(await lireFichier(A_VENIR), unJour("2026-12-03", { motif: "Motif donné" }));
  egal(await Store.lire(SANS_SANTE), avant, "un jour sans motif de santé n'est pas réécrit");
});
bloc(
  "rien d'autre ne change dans le jour : ni les absents que la cantine a comptés, ni le reste de l'appel",
  async () => {
    const jour = {
      date: "2026-09-14",
      absents: ["Alice", "Bruno"], // comptés le matin ; l'appel de l'après-midi n'a pas été fait
      appel: {
        matin: { absents: ["Alice", "Bruno"], valide: "08:40" },
        apm: { absents: ["Alice"], valide: null },
        motifs: { Alice: { motif: "Maladie" } },
      },
    };
    relierUnDossier({ [PASSE]: jour });
    Crochets.annoncer("dossier:branche");
    await attendre(dossierRevu);
    jour.appel.motifs.Alice.motif = "Motif donné";
    egal(await lireFichier(PASSE), jour);
  }
);
bloc("les copies d'un autre poste changent aussi ; une copie abîmée est laissée telle quelle", async () => {
  const copie = PASSE + ".conflit-2026-09-14-1012",
    coupee = PASSE + ".conflit-2026-09-14-1013";
  relierUnDossier({
    [copie]: unJour("2026-09-14", { motif: "Maladie", note: "mot reçu" }),
    [coupee]: '{"appel": "Mal',
  });
  Crochets.annoncer("dossier:branche");
  await attendre(dossierRevu);
  egal(await lireFichier(copie), unJour("2026-09-14", { motif: "Motif donné", note: "mot reçu" }));
  egal(await Store.lire(coupee), '{"appel": "Mal');
});
bloc("une sauvegarde restaurée ramène les anciens motifs : les jours sont revus", async () => {
  relierUnDossier(classe());
  Crochets.annoncer("dossier:branche");
  await attendre(dossierRevu);
  poserFichier(PASSE, unJour("2026-09-14", { motif: "Maladie" }));
  Store.retablir({ dir: Store.dir, memoire: { prefs: {} }, connus: {} }); // les préférences d'alors
  Crochets.annoncer("dossier:recharge");
  await attendre(async () => (await motifDAlice(PASSE)) === "Motif donné");
});
bloc("un fichier illisible ou une écriture refusée : le reste est fait, et le poste recommencera", async () => {
  relierUnDossier({ ...classe(), "suivi/2026-09-15.json": '{"date": "2026-0' });
  Crochets.annoncer("dossier:branche");
  await attendre(async () => (await motifDAlice(PASSE)) === "Motif donné");
  egal(dossierRevu(), false, "un jour n'a pas été lu : le dossier n'est pas noté comme revu");
  poserFichier("suivi/2026-09-15.json", unJour("2026-09-15", { motif: "Maladie" }));
  Crochets.annoncer("dossier:branche"); // le lendemain
  await attendre(dossierRevu);
  egal(Prefs.lire().motifsADire.jours, 3, "l'explication compte les jours des deux passages");
  relierUnDossier(classe());
  refuserEcriture(/2026-09-14/);
  Crochets.annoncer("dossier:branche");
  await attendre(async () => (await motifDAlice(A_VENIR)) === "Motif donné");
  await attendre(() => Store.aReprendre.size === 1);
  egal(await motifDAlice(PASSE), "Maladie");
  egal(dossierRevu(), false);
});
bloc("un remplaçant, ou un dossier en lecture seule : rien n'est réécrit", async () => {
  relierUnDossier(classe());
  Store.lectureSeule = "autre fenêtre";
  Crochets.annoncer("dossier:branche");
  Store.lectureSeule = null;
  const actif = ModeRemplacant.actif;
  ModeRemplacant.actif = () => true;
  Crochets.annoncer("dossier:branche");
  await new Promise(fini => setTimeout(fini, 30));
  ModeRemplacant.actif = actif;
  egal([await motifDAlice(PASSE), dossierRevu()], ["Maladie", false]);
  vrai(Store.dir instanceof DossierMemoire);
});
// les deux derniers : la classe est ensuite « démarrée » pour de bon
bloc(
  "Glacis fermé avant que l'explication soit lue : elle attend, avec les jours où une note est à relire",
  async () => {
    relierUnDossier(classe());
    Crochets.annoncer("dossier:branche");
    await attendre(dossierRevu);
    egal(Prefs.lire().motifsADire, { jours: 2, notes: ["2026-09-14"] });
    const { ouvrir } = Dialogue,
      { actif } = ModeRemplacant,
      montrees = [];
    let repondre;
    Dialogue.ouvrir = contenu => {
      montrees.push(String(contenu));
      return new Promise(fermer => (repondre = fermer));
    };
    const rafraichir = async () => {
      Crochets.annoncer("rafraichir");
      await new Promise(fini => setTimeout(fini, 20));
    };
    await rafraichir();
    egal(montrees, [], "pas avant « Commencer »");
    marquerDemarre();
    ModeRemplacant.actif = () => true;
    await rafraichir();
    ModeRemplacant.actif = actif;
    egal(montrees, [], "pas à un remplaçant");
    await rafraichir();
    repondre(null); // Échap, un clic à côté, ou une autre fenêtre
    await rafraichir();
    egal([montrees.length, Prefs.lire().motifsADire.jours], [1, 2], "elle ne revient qu'à la prochaine ouverture");
    Dialogue.ouvrir = ouvrir;
    vrai(montrees[0].includes("2 journées déjà enregistrées") && montrees[0].includes("14/09/2026"), montrees[0]);
    egal(/Alice|Bruno/.test(montrees[0]), false, "aucun prénom : la fenêtre peut s'ouvrir devant la classe");
  }
);
bloc(
  "sans dossier relié : les jours que garde le navigateur sont revus, sans noter le dossier comme revu",
  async () => {
    relierUnDossier();
    Store.retablir({ dir: null, memoire: { prefs: {} }, connus: {} });
    localStorage.setItem(
      "glacis:jour:2026-09-14",
      JSON.stringify(unJour("2026-09-14", { motif: "Maladie", note: "mot reçu" }))
    );
    Crochets.annoncer("rafraichir");
    await attendre(() => !localStorage.getItem("glacis:jour:2026-09-14").includes("Maladie"));
    egal(
      JSON.parse(localStorage.getItem("glacis:jour:2026-09-14")),
      unJour("2026-09-14", { motif: "Motif donné", note: "mot reçu" })
    );
    egal([dossierRevu(), Prefs.lire().motifsADire], [false, { jours: 1, notes: ["2026-09-14"] }]);
  }
);
