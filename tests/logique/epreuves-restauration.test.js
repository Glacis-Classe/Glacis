// couvre: coeur/sauvegardes.js coeur/sauvegardes-restauration.js coeur/sauvegardes-fichiers.js coeur/stockage.js
/* Restauration d'une sauvegarde quand autre chose arrive en même temps : relecture refusée, changement fait ici ou sur un autre poste,
   fichier vide ou abîmé, version plus récente. Le courant coupé, les refus et la clé retirée, à chaque étape, ont leurs fichiers
   (epreuves-restauration-coupure, -refus-durable, -refus-passager, -cle-retiree). Le dossier est tout entier dans l'état d'avant, ou tout entier dans celui de la
   sauvegarde, jamais entre les deux ; ce que Glacis en dit est vrai ; l'état remplacé est toujours gardé quelque part. */
import { Dossier, Store, allumerGlacis, messages, photo, surveiller } from "./dossier-a-pannes.mjs";
import { ANCIEN, classeSauvegardee, enTexte, etatEntier, preparations, restaurer } from "./classe-sauvegardee.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { FormatDossier } from "../../src/coeur/format-dossier.js";
import { Sauvegarde } from "../../src/coeur/sauvegardes.js";

bloc(
  "restauration réussie mais relecture refusée : Glacis ne dit pas que les données d'avant sont revenues",
  async () => {
    const vraiDossier = await classeSauvegardee();
    let basculee = false,
      restauree = false;
    const { dossier } = surveiller(vraiDossier, ({ geste, chemin }) => {
      if (chemin.endsWith("_bascule.json") && geste === "fermer") basculee = true;
      if (chemin === "sauvegardes/_restauration" && geste === "retirer") restauree = basculee;
      return restauree && geste === "lire" && chemin === "reglages/tirage.json"
        ? new DOMException("panne d'essai", "NotReadableError")
        : undefined;
    });
    await restaurer(dossier);
    egal(await etatEntier(vraiDossier, "relecture refusée"), "après");
    egal(Store.dir, null, "débranché");
    vrai(!messages.some(texte => texte.includes("données d'avant ont été remises")), messages.join(" | "));
    vrai(
      messages.some(texte => texte.includes("est restaurée")),
      messages.join(" | ")
    );
  }
);

bloc("restauration : un fichier changé ailleurs après la copie de sécurité n'est pas perdu", async () => {
  const vraiDossier = await classeSauvegardee(),
    AILLEURS = enTexte({ passes: ["Chloé"], nombre: 1 });
  let pose = false;
  const { dossier } = surveiller(vraiDossier, ({ chemin }) => {
    if (pose || !chemin.endsWith("_restauration/_bascule.json")) return;
    pose = true;
    vraiDossier.poser("reglages/tirage.json", AILLEURS); // un autre poste enregistre
  });
  egal(await restaurer(dossier), true);
  egal(await etatEntier(vraiDossier, "autre poste"), "après");
  vrai(Object.values(await photo(vraiDossier)).includes(AILLEURS), "la version de l'autre poste est gardée");
  vrai(
    messages.some(texte => /autre poste.*reglages\/tirage\.json\.conflit-/.test(texte)),
    "et Glacis dit où : " + messages
  );
});

for (const contenu of ["\0\0\0\0", " \n"])
  bloc(
    `restaurer parce qu'un fichier ne contient plus rien (${JSON.stringify(contenu)}) : aucun autre poste`,
    async () => {
      const dossier = await classeSauvegardee();
      dossier.poser("reglages/tirage.json", contenu); // ce que laisse une coupure de courant
      egal(await restaurer(dossier), true);
      egal(await etatEntier(dossier, "fichier vide restauré"), "après");
      egal(
        Object.keys(await photo(dossier)).filter(chemin => chemin.includes(".conflit-")),
        []
      );
      vrai(!messages.some(texte => texte.includes("Gardé à côté")), messages.join(" | "));
    }
  );

bloc("restaurer une sauvegarde qui avait un fichier abîmé : Glacis dit qu'il n'est pas revenu", async () => {
  const dossier = await classeSauvegardee();
  await allumerGlacis(dossier);
  dossier.poser("reglages/tirage.json", '{"passes": ["Ali'); // abîmé pendant la séance
  egal(await Sauvegarde.faire("2026-11-05_10-00-00-000_bbbbb"), true);
  dossier.poser("reglages/tirage.json", enTexte({ passes: ["Bruno", "Chloé"], nombre: 2 })); // refait depuis
  egal(await Sauvegarde.restaurer("2026-11-05_10-00-00-000_bbbbb"), true);
  egal(JSON.parse((await photo(dossier))["reglages/tirage.json"]).nombre, 2);
  vrai(/restaurée, sauf .*reglages\/tirage\.json/.test(messages.at(-1)), messages.at(-1));
});

bloc("restauration : ce qui change ici pendant qu'elle se fait n'écrase pas les données restaurées", async () => {
  const vraiDossier = await classeSauvegardee();
  let change = false;
  const { dossier } = surveiller(vraiDossier, ({ geste, chemin }) => {
    if (change || geste !== "ouvrir" || chemin !== "reglages/tirage.json") return;
    change = true;
    Store.set("eleves", { ...Store.get("eleves"), liste: ["Alice", "Bruno", "Chloé"] });
    Store.vider();
  });
  egal(await restaurer(dossier), true);
  await Store.vider();
  egal(await etatEntier(vraiDossier, "changement pendant la bascule"), "après");
  egal(Store.get("eleves"), ANCIEN["reglages/eleves.json"], "l'écran montre la sauvegarde");
  const aCote = Object.keys(await photo(vraiDossier)).filter(chemin => chemin.includes(".conflit-"));
  egal(aCote, [], "et rien ne fait croire que deux postes se contredisent");
});

bloc("restauration finie, carnet qui ne se retire pas du premier coup : elle n'est pas annulée", async () => {
  const vraiDossier = await classeSauvegardee();
  let ecrit = false,
    refuses = 0;
  const { dossier } = surveiller(vraiDossier, ({ geste, chemin }) => {
    if (!chemin.endsWith("_restauration/_bascule.json")) return;
    ecrit ||= geste === "fermer";
    if (ecrit && geste === "retirer" && refuses++ === 0)
      return new DOMException("fichier tenu", "NoModificationAllowedError");
  });
  egal(await restaurer(dossier), true, messages.join(" | "));
  vrai(refuses > 1, "refusé une fois, réessayé");
  egal(await etatEntier(vraiDossier, "carnet tenu un instant"), "après");
  egal(await preparations(vraiDossier), []);
});

bloc("restauration : un jour passé déjà ouvert à l'écran est relu lui aussi", async () => {
  const dossier = await classeSauvegardee();
  await allumerGlacis(dossier);
  await Store.ecrire("suivi/2026-10-01.json", enTexte({ date: "2026-10-01", absents: ["Bruno"] }));
  egal((await Store.lireCle("jour:2026-10-01")).absents, ["Bruno"]);
  egal(await Sauvegarde.restaurer("2026-11-04_10-00-00-000_aaaaa"), true);
  egal((await Store.lireCle("jour:2026-10-01")).absents, ["Alice"], "celui de la sauvegarde");
});

bloc("restauration : une copie mal écrite par le disque se voit avant de toucher à la classe", async () => {
  const vraiDossier = await classeSauvegardee(),
    PREPAREE = "sauvegardes/_restauration/reglages/tirage.json";
  const { dossier, surveillance } = surveiller(vraiDossier, ({ geste, chemin }) => {
    if (geste === "lire" && chemin === PREPAREE) vraiDossier.poser(PREPAREE, "{}");
  });
  egal(await restaurer(dossier), false);
  vrai(messages.at(-1).includes("Copie altérée"), messages.at(-1));
  egal(await etatEntier(vraiDossier, "préparation mal écrite"), "avant");
  egal(
    surveillance.acces.some(({ geste, chemin }) => geste === "ouvrir" && chemin.endsWith("_bascule.json")),
    false,
    "la bascule n'a pas commencé"
  );
});

bloc("restaurer une sauvegarde d'une version plus récente de Glacis : refusé, rien ne change", async () => {
  const dossier = await classeSauvegardee(),
    nom = "2026-11-04_10-00-00-000_aaaaa";
  await allumerGlacis(dossier);
  await Store.ecrire(FormatDossier.CHEMIN, JSON.stringify({ formatVersion: FormatDossier.ACTUEL + 1 }));
  egal(await Sauvegarde.faire("2026-11-05_10-00-00-000_bbbbb"), true);
  await Store.ecrire(FormatDossier.CHEMIN, FormatDossier.texte());
  egal(await Sauvegarde.restaurer("2026-11-05_10-00-00-000_bbbbb"), false);
  vrai(messages.at(-1).includes("version plus récente de Glacis"), messages.at(-1));
  egal(await etatEntier(dossier, "sauvegarde plus récente"), "avant");
  egal(await Sauvegarde.restaurer(nom), true, "une autre sauvegarde se restaure");
  egal(Dossier.donneesLues, true);
});
