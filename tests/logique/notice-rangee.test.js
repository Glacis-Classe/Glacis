// couvre: remplacant/notice-rangee.js
/* La notice du remplaçant, sur un dossier en mémoire et une base du navigateur simulée : l'ordinateur n'en garde une copie
   que tant que le dossier ne l'a pas. Les notices sont des textes fictifs. */
import { baseDuNavigateur } from "./base-en-memoire.mjs";
import { choisirLeDossier, navigateurNeuf } from "./changer-de-classe.mjs";
import { unDossier } from "./dossier-a-pannes.mjs";
import { Store, fichiersDuDossier, refuserEcriture, relierUnDossier } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { ModeRemplacant } from "../../src/coeur/edition.js";
import { Prefs } from "../../src/coeur/preferences.js";
import { HorsLigne } from "../../src/coeur/stockage-navigateur.js";
import { NoticeRangee } from "../../src/remplacant/notice-rangee.js";

const CHEMIN = "reglages/notice-remplacant.docx";
const base = baseDuNavigateur.contenu;
const notice = texte => new File([texte], "notice.docx");
const texteDeLaNotice = async () => (await NoticeRangee.fichier())?.text() ?? null;
/** Un dossier neuf et une base du navigateur vide. */
const repartir = fichiers => {
  base.clear();
  return relierUnDossier(fichiers);
};

bloc(
  "importer avec le dossier : la notice est dans le dossier, l'ordinateur n'en garde rien, même après lecture",
  async () => {
    repartir();
    base.set("notice-remp", notice("ancienne copie"));
    await NoticeRangee.importer(notice("notice neuve"));
    egal(await Store.lire(CHEMIN), "notice neuve");
    egal(await texteDeLaNotice(), "notice neuve");
    egal([...base.keys()], []);
    egal(Prefs.lire().notice.nom, "notice.docx");
  }
);

bloc(
  "importer sans le dossier, ou refusée par lui : elle attend, se lit, puis se range et s'efface de l'ordinateur",
  async () => {
    const dossier = repartir({ [CHEMIN]: "vieille notice" });
    Store.retablir({ dir: null });
    await NoticeRangee.importer(notice("sans dossier"));
    egal(await texteDeLaNotice(), "sans dossier");
    Store.retablir({ dir: dossier });
    egal(await texteDeLaNotice(), "sans dossier", "la plus récente passe avant celle du dossier");
    await NoticeRangee.rangerCeQuiAttend();
    egal(await Store.lire(CHEMIN), "sans dossier");
    egal([...base.keys()], []);

    repartir();
    refuserEcriture(/notice-remplacant/);
    await NoticeRangee.importer(notice("refusée"));
    await NoticeRangee.rangerCeQuiAttend();
    egal(await texteDeLaNotice(), "refusée", "rien n'est perdu tant que le dossier refuse");
  }
);

bloc("copie d'une version d'avant : effacée si le dossier a la notice, rendue au dossier s'il l'a perdue", async () => {
  repartir({ [CHEMIN]: "notice du dossier" });
  base.set("notice-remp", notice("vieille copie"));
  await NoticeRangee.rangerCeQuiAttend();
  egal(await Store.lire(CHEMIN), "notice du dossier");
  egal([...base.keys()], []);

  repartir();
  Prefs.ecrire({ notice: { nom: "notice.docx", date: "2026-11-05T08:00:00.000Z" } });
  base.set("notice-remp", notice("seule copie"));
  await NoticeRangee.rangerCeQuiAttend();
  egal(await Store.lire(CHEMIN), "seule copie");
  egal([...base.keys()], []);
});

bloc("dossier d'une autre classe : la copie n'y est ni écrite, ni montrée", async () => {
  repartir();
  base.set("notice-remp", notice("autre classe"));
  await NoticeRangee.rangerCeQuiAttend();
  vrai(!(await fichiersDuDossier()).includes(CHEMIN));
  egal(await texteDeLaNotice(), null);
});

bloc(
  "choisir un dossier : la notice qui attend entre dans le premier ; pour une autre classe, elle s'oublie",
  async () => {
    navigateurNeuf();
    await NoticeRangee.importer(notice("première classe"));
    const premiere = await choisirLeDossier(unDossier());
    egal([premiere.questions, [...base.keys()]], [[], ["dossier"]]);
    egal(await Store.lire(CHEMIN), "première classe");

    Store.retablir({ dir: null });
    await NoticeRangee.importer(notice("première classe, corrigée"));
    HorsLigne.vider();
    const seconde = await choisirLeDossier(unDossier({ "reglages/eleves.json": "{}" }), "oublier");
    vrai(seconde.questions[0].includes(": la notice du remplaçant."), seconde.questions[0]);
    egal([...base.keys()], ["dossier"]);
    vrai(!(await fichiersDuDossier()).includes(CHEMIN));
  }
);

bloc("mode remplaçant : rien n'est rangé avant le retour de l'enseignant", async () => {
  repartir();
  base.set("notice-a-ranger", notice("en attente"));
  const actif = ModeRemplacant.actif;
  ModeRemplacant.actif = () => true;
  await NoticeRangee.rangerCeQuiAttend();
  ModeRemplacant.actif = actif;
  vrai(!(await fichiersDuDossier()).includes(CHEMIN));
  egal(await texteDeLaNotice(), "en attente");
});
