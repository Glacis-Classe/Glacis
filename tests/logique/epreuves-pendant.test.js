// couvre: coeur/stockage-ecritures.js coeur/stockage-fichiers.js coeur/stockage-postes.js coeur/stockage.js coeur/sauvegardes.js
/* Ce qui change pendant que Glacis écrit, relit ou restaure : le disque est lent (clé USB, Nuage), l'enseignant continue. Ce
   qu'il fait à cet instant n'est jamais écrasé par ce qui était en route, ni oublié parce que l'écriture d'avant a réussi. */
import { ANCIEN, classeSauvegardee, etatEntier, restaurer } from "./classe-sauvegardee.mjs";
import {
  Dossier,
  Store,
  allumerGlacis,
  finDesSuites,
  messages,
  photo,
  surveiller,
  unDossier,
} from "./dossier-a-pannes.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { HorsLigne } from "../../src/coeur/stockage-navigateur.js";
import { maintenant } from "../../src/coeur/temps.js";

const FICHIER = "reglages/tirage.json";
const tirage = (...passes) => ({ passes, nombre: 1 });
const patienter = duree => new Promise(fin => setTimeout(fin, duree));

/** Une classe branchée, et ce qui se passe, une seule fois, à un accès choisi : `pendant` reçoit le geste et le dossier, l'accès
 *  attend 30 ms, puis passe. */
async function classeLente() {
  localStorage.clear();
  const vraiDossier = unDossier({
      [FICHIER]: tirage("Alice"),
      "reglages/eleves.json": { liste: ["Alice"] },
      "reglages/preferences.json": { derniereSauvegarde: maintenant().toISOString() }, // sinon une sauvegarde s'en mêle
    }),
    moment = { quand: () => false, pendant: () => {}, refuser: () => false };
  const { dossier } = surveiller(vraiDossier, acces => {
    if (moment.refuser(acces)) return new DOMException("panne d'essai", "NotAllowedError");
    if (!moment.quand(acces)) return;
    moment.quand = () => false;
    moment.pendant();
    return patienter(30);
  });
  egal(await allumerGlacis(dossier), undefined);
  await finDesSuites();
  await Store.file;
  messages.length = 0;
  return { vraiDossier, moment };
}
const contenu = async dossier => JSON.parse((await photo(dossier))[FICHIER]);
const fermeture = ({ geste, chemin }) => geste === "fermer" && chemin === FICHIER;
const lecture = ({ geste, chemin }) => geste === "lire" && chemin === FICHIER;

bloc("disque lent : deux enregistrements rapprochés ne se croisent pas, le dernier reste", async () => {
  const { vraiDossier, moment } = await classeLente();
  let second;
  moment.quand = fermeture;
  moment.pendant = () => {
    Store.set("tirage", tirage("second"));
    second = Store.vider();
  };
  Store.set("tirage", tirage("premier"));
  await Store.vider();
  await second;
  egal(await contenu(vraiDossier), tirage("second"));
});

bloc("une écriture refusée se refait toute seule, puis les attentes reviennent à leur durée de départ", async () => {
  const { vraiDossier, moment } = await classeLente();
  Store.delaiReprise = 20; // une demi-minute, d'ordinaire
  moment.refuser = ({ change, chemin }) => change && chemin === FICHIER;
  Store.set("tirage", tirage("premier"));
  egal(await Store.vider(), false);
  moment.refuser = () => false;
  await patienter(80);
  await Store.file;
  egal(await contenu(vraiDossier), tirage("premier"));
  egal([[...Store.aReprendre], Store.delaiReprise], [[], 30000]);
});

bloc("changé pendant une écriture qui réussit : la copie du navigateur reste jusqu'à l'écriture suivante", async () => {
  const { vraiDossier, moment } = await classeLente();
  moment.refuser = ({ change, chemin }) => change && chemin === FICHIER;
  Store.set("tirage", tirage("premier"));
  await Store.vider();
  egal(HorsLigne.liste(), ["tirage"], "refusé : gardé dans le navigateur");
  moment.refuser = () => false;
  moment.quand = fermeture;
  moment.pendant = () => Store.set("tirage", tirage("second"));
  Store.set("tirage", tirage("premier", "bis"));
  await Store.vider();
  egal(await contenu(vraiDossier), tirage("premier", "bis"));
  egal(await allumerGlacis(vraiDossier), undefined); // courant coupé avant l'écriture suivante
  egal(Store.get("tirage"), tirage("second"), "ce que le navigateur gardait");
});

bloc("changé pendant que Glacis relit le dossier : l'ancien fichier ne prend pas sa place", async () => {
  const { vraiDossier, moment } = await classeLente();
  let ancienLu = false;
  moment.quand = acces => ancienLu || ((ancienLu = lecture(acces)), false); // juste après avoir lu l'ancien fichier
  moment.pendant = () => Store.set("tirage", tirage("pendant"));
  await Dossier.recharger();
  egal(Store.get("tirage"), tirage("pendant"));
  await Store.vider();
  egal(await contenu(vraiDossier), tirage("pendant"));
});

bloc("changé pendant une relecture qui échoue : débranché, puis courant coupé, le changement est là", async () => {
  const { vraiDossier, moment } = await classeLente();
  moment.quand = lecture;
  moment.pendant = () => {
    Store.set("tirage", tirage("pendant"));
    moment.refuser = () => true;
  };
  await Dossier.recharger().catch(() => {});
  egal(Store.dir, null, "débranché");
  egal(await allumerGlacis(vraiDossier), undefined);
  egal(Store.get("tirage"), tirage("pendant"));
  egal(await contenu(vraiDossier), tirage("pendant"));
});

bloc("débranché pendant une écriture qui finit quand même : ce qu'un autre poste change ensuite reste", async () => {
  const { vraiDossier, moment } = await classeLente();
  moment.quand = fermeture;
  moment.pendant = () => Dossier.debrancher(new DOMException("parti", "NotFoundError"));
  Store.set("tirage", tirage("ici"));
  await Store.vider();
  egal(await contenu(vraiDossier), tirage("ici"), "l'écriture commencée est allée au bout");
  vraiDossier.poser(FICHIER, JSON.stringify(tirage("l'autre poste")));
  egal(await allumerGlacis(vraiDossier), undefined);
  egal(Store.get("tirage"), tirage("l'autre poste"));
  egal(await contenu(vraiDossier), tirage("l'autre poste"));
});

bloc("un autre poste a enregistré ; changé ici pendant qu'on le relit : rien ne disparaît", async () => {
  const { vraiDossier, moment } = await classeLente();
  vraiDossier.poser(FICHIER, JSON.stringify(tirage("ailleurs")));
  moment.quand = lecture;
  moment.pendant = () => Store.set("tirage", tirage("pendant"));
  await Store.relireModifiees();
  await Store.vider();
  const versions = Object.entries(await photo(vraiDossier))
    .filter(([chemin]) => chemin.startsWith(FICHIER))
    .map(([, texte]) => JSON.parse(texte).passes[0]);
  egal(versions.sort(), ["ailleurs", "pendant"], "l'une dans le fichier, l'autre à côté");
});

bloc("deux postes en désaccord ; changé ici pendant la copie à côté : la copie a le dernier état", async () => {
  const { vraiDossier, moment } = await classeLente();
  vraiDossier.poser(FICHIER, JSON.stringify(tirage("ailleurs")));
  moment.quand = ({ geste, chemin }) => geste === "fermer" && chemin.includes(".conflit-");
  moment.pendant = () => Store.set("tirage", tirage("ici", "puis encore"));
  Store.set("tirage", tirage("ici"));
  await Store.vider();
  const fichiers = await photo(vraiDossier),
    [copie] = Object.keys(fichiers).filter(chemin => chemin.includes(".conflit-"));
  egal(JSON.parse(fichiers[copie]), tirage("ici", "puis encore"));
  egal(await contenu(vraiDossier), tirage("ailleurs"));
});

/** Restaure pendant que cette donnée change, juste après la copie de sécurité, et que le disque refuse de l'écrire. */
async function restaurerPendantUnRefus(cle, changement) {
  const vraiDossier = await classeSauvegardee();
  let refusee = false,
    bascule = false;
  const { dossier } = surveiller(vraiDossier, ({ geste, chemin, change }) => {
    bascule ||= geste === "fermer" && chemin.endsWith("_bascule.json");
    if (!refusee && geste === "fermer" && /avant-restauration_.*manche-1\.txt$/.test(chemin)) {
      refusee = true;
      Store.set(cle, { ...Store.get(cle), ...changement });
      Store.vider();
    }
    if (refusee && !bascule && change && chemin === Store.chemin(cle))
      return new DOMException("tenu", "NotAllowedError");
  });
  return { vraiDossier, rendu: await restaurer(dossier) };
}

for (const cle of ["tirage", "prefs"])
  bloc(
    `changé et refusé par le disque juste avant la bascule (${cle}) : la restauration renonce, rien n'est mélangé`,
    async () => {
      const { vraiDossier, rendu } = await restaurerPendantUnRefus(cle, { passes: ["refusé"] });
      egal(rendu, false);
      egal(await etatEntier(vraiDossier, "restauration abandonnée"), "avant");
      vrai(
        messages.some(texte => /Restauration impossible : un changement tout récent.*recommencez$/.test(texte)),
        messages.join(" | ")
      );
      egal(await allumerGlacis(vraiDossier), undefined);
      egal(Store.get(cle).passes, ["refusé"], "ce changement attendait dans le navigateur");
      egal(Store.get("eleves").liste, ["Alice", "Bruno"]);
    }
  );

bloc("une écriture lente encore en route quand la restauration commence ne passe pas par-dessus", async () => {
  const vraiDossier = await classeSauvegardee();
  let enRoute = false;
  const { dossier } = surveiller(vraiDossier, ({ geste, chemin }) => {
    // la copie de sécurité est finie, la bascule va commencer
    if (!enRoute && geste === "fermer" && /avant-restauration_.*manche-1\.txt$/.test(chemin)) {
      enRoute = true;
      Store.set("tirage", { ...Store.get("tirage"), passes: ["en route"] });
      Store.vider();
    }
    if (enRoute && geste === "fermer" && chemin === FICHIER) return patienter(60);
  });
  egal(await restaurer(dossier), true, messages.join(" | "));
  await Store.vider();
  await patienter(80);
  egal(await etatEntier(vraiDossier, "écriture en route"), "après");
  egal(Store.get("tirage"), ANCIEN[FICHIER]);
  const gardes = Object.entries(await photo(vraiDossier)).filter(([chemin]) => chemin.includes(".conflit-"));
  egal(gardes.length, 1, "ce qui a été écrit entre la copie de sécurité et la bascule est à côté : " + messages);
  vrai(gardes[0][1].includes("en route"));
});
