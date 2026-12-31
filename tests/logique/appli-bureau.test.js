// couvre: coeur/appli-bureau.js coeur/pannes-du-dossier.js
/* Le dossier de la classe vu par l'application de bureau (coeur/appli-bureau.js) : mêmes gestes que dans le navigateur, un
   fichier neuf qui n'existe qu'une fois écrit, et une panne du disque qui ne passe jamais pour une absence. L'application
   elle-même (src-tauri) est remplacée par un dossier en mémoire qui répond comme elle : ses erreurs sont de simples textes. */
import { Store, relierUnDossier } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { AppliBureau, DossierBureau } from "../../src/coeur/appli-bureau.js";
import { raisonDeLaPanne } from "../../src/coeur/pannes-du-dossier.js";
import { Dossier } from "../../src/coeur/stockage.js";

const TENU = "un autre logiciel tient ce fichier ; la nouvelle version est gardée à côté";
let fichiers, refuser, ecritures;

/** Ce que répond l'application pour chaque commande. */
const COMMANDES = {
  /** Un fichier, un dossier (quand un fichier est dedans), ou rien. */
  infos({ chemin }) {
    if (fichiers.has(chemin)) return { dossier: false, taille: fichiers.get(chemin).length, modif: 1 };
    return [...fichiers.keys()].some(autre => autre.startsWith(chemin + "/"))
      ? { dossier: true, taille: 0, modif: 1 }
      : null;
  },
  lister({ chemin }) {
    const dedans = [...fichiers.keys()].filter(autre => autre.startsWith(chemin + "/"));
    return dedans.map(autre => ({ nom: autre.slice(chemin.length + 1), dossier: false }));
  },
  lire({ chemin }) {
    if (!fichiers.has(chemin)) throw "fichier introuvable";
    return new TextEncoder().encode(fichiers.get(chemin)).buffer;
  },
  creer_dossier: () => null,
  ecrire(octets, { headers }) {
    ecritures.push(decodeURIComponent(headers.chemin));
    fichiers.set(ecritures.at(-1), new TextDecoder().decode(octets));
  },
  supprimer: ({ chemin }) => void fichiers.delete(chemin),
};

/** Relie un dossier vide, tenu par l'application. */
function relierParLApplication() {
  fichiers = new Map();
  ecritures = [];
  refuser = () => null;
  window.__TAURI__ = {
    core: {
      /** Joue une commande, sauf si l'épreuve la refuse. */
      invoke: async (commande, donnees, options) => {
        const refus = refuser(commande, donnees?.chemin ?? "");
        if (refus) throw refus;
        return COMMANDES[commande](donnees, options);
      },
    },
  };
  relierUnDossier();
  Store.retablir({ dir: new DossierBureau("C:/Glacis", "Glacis"), memoire: {}, connus: {} });
}
/** L'erreur que rend ce travail (undefined s'il réussit). */
const erreurDe = travail => travail.then(() => undefined).catch(erreur => erreur);

bloc("le dossier choisi dans l'application n'est retenu ici qu'une fois branché", async () => {
  relierParLApplication();
  localStorage.clear();
  COMMANDES.choisir_dossier = () => null;
  egal([await AppliBureau.choisirDossier(), AppliBureau.chemin()], [null, ""], "l'enseignant renonce");
  COMMANDES.choisir_dossier = () => "D:/Classe/Glacis";
  const choisi = await AppliBureau.choisirDossier();
  egal([choisi.name, AppliBureau.chemin()], ["Glacis", ""]);
  Dossier.retablir({ handle: choisi });
  Dossier.retenirLeLien();
  egal(AppliBureau.chemin(), "D:/Classe/Glacis");
  Dossier.retablir({ handle: null });
});

bloc("un fichier neuf n'existe qu'une fois écrit en entier", async () => {
  relierParLApplication();
  const dossier = Store.dir;
  const poignee = await dossier.getFileHandle("notes.json", { create: true });
  const ecriture = await poignee.createWritable();
  await ecriture.write("une première moitié, ");
  egal(fichiers.size, 0, "rien dans le dossier avant la fin");
  egal((await erreurDe(dossier.getFileHandle("notes.json")))?.name, "NotFoundError", "il n'est pas encore là");
  await ecriture.write("une seconde");
  await ecriture.close();
  egal([...fichiers], [["C:/Glacis/notes.json", "une première moitié, une seconde"]], "écrit en entier");
  egal(ecritures.length, 1, "en une seule fois");
  const relu = await poignee.getFile();
  egal(await relu.text(), "une première moitié, une seconde", "relu par la même poignée");
  egal(relu.lastModified, 1, "la date du disque : un cahier Word déjà lu ne se relit pas à chaque ouverture");
});

bloc("une écriture abandonnée ne laisse rien, ni fichier vide ni version à moitié", async () => {
  relierParLApplication();
  fichiers.set("C:/Glacis/ancien.json", "avant");
  for (const nom of ["neuf.json", "ancien.json"]) {
    const ecriture = await (await Store.dir.getFileHandle(nom, { create: true })).createWritable();
    await ecriture.write("à moitié");
    await ecriture.abort();
  }
  egal([...fichiers], [["C:/Glacis/ancien.json", "avant"]], "le dossier n'a pas changé");
});

bloc("un disque qui ne répond pas n'est jamais pris pour un fichier absent", async () => {
  relierParLApplication();
  fichiers.set("C:/Glacis/reglages/eleves.json", '{"eleves":["Zoé"]}');
  refuser = commande => commande === "infos" && "le périphérique n'est pas prêt";
  egal(
    (await erreurDe(Store.lire("reglages/eleves.json", true)))?.message,
    "le périphérique n'est pas prêt",
    "lecture"
  );
  vrai(await erreurDe(Store.ecrire("reglages/eleves.json", "{}")), "écriture refusée");
  egal(fichiers.get("C:/Glacis/reglages/eleves.json"), '{"eleves":["Zoé"]}', "le fichier n'est pas touché");
});

bloc("un seul fichier refusé, sa fiche ou son contenu : ni absent, ni vide", async () => {
  relierParLApplication();
  const CHEMIN = "C:/Glacis/reglages/eleves.json";
  fichiers.set(CHEMIN, '{"eleves":["Zoé"]}');
  for (const refusee of ["infos", "lire"]) {
    refuser = (commande, chemin) => commande === refusee && chemin === CHEMIN && TENU;
    egal((await erreurDe(Store.lire("reglages/eleves.json", true)))?.message, TENU, refusee);
  }
});

bloc("chercher un sous-dossier absent ne le crée pas", async () => {
  relierParLApplication();
  const demandes = [];
  refuser = commande => void demandes.push(commande);
  egal((await erreurDe(Store.dir.getDirectoryHandle("rapports")))?.name, "NotFoundError");
  egal(demandes, ["infos"]);
  await Store.dir.getDirectoryHandle("rapports", { create: true });
  egal(demandes, ["infos", "infos", "creer_dossier"]);
});

bloc("un refus de l'application se dit avec ses mots", async () => {
  relierParLApplication();
  fichiers.set("C:/Glacis/notes.json", "avant");
  refuser = commande => commande === "ecrire" && TENU;
  const refus = await erreurDe(Store.ecrire("notes.json", "après"));
  vrai(refus instanceof Error, "une vraie erreur, avec un message");
  egal(raisonDeLaPanne(refus), TENU, "les mots de l'application");
  egal(fichiers.get("C:/Glacis/notes.json"), "avant", "l'ancienne version reste");
});

bloc("des octets s'écrivent tels quels, comme un texte ou un morceau annoncé « write »", async () => {
  relierParLApplication();
  await Store.ecrire("documents/image.bin", new TextEncoder().encode("octets"));
  egal(fichiers.get("C:/Glacis/documents/image.bin"), "octets");
  const ecriture = await (await Store.dir.getFileHandle("notes.txt", { create: true })).createWritable();
  await ecriture.write({ type: "write", data: "morceau" });
  await ecriture.close();
  egal(fichiers.get("C:/Glacis/notes.txt"), "morceau");
});

bloc("deux poignées du même fichier se reconnaissent, pas celles de deux fichiers", async () => {
  relierParLApplication();
  const [notes, memes, autres] = await Promise.all(
    ["notes.txt", "notes.txt", "autres.txt"].map(nom => Store.dir.getFileHandle(nom, { create: true }))
  );
  egal(
    [await notes.isSameEntry(memes), await notes.isSameEntry(autres), await notes.isSameEntry(Store.dir)],
    [true, false, false]
  );
});
