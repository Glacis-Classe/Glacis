// couvre: atelier/atelier-fiches-deux-postes.js
/* Une fiche de l'Atelier ouverte ici et enregistrée sur un autre poste entre-temps : ce que « Enregistrer » garde. Les trois
   versions (à l'ouverture, ici, là-bas) sont données par leur empreinte, comme l'Atelier les compare. */
import "./page-vide.mjs";
import { bloc, egal } from "./verifications.mjs";
import { reunirLaFiche } from "../../src/atelier/atelier-fiches-deux-postes.js";

const OUVERTE = { id: "f1", nom: "Les dizaines", format: "a5", domaine: "ma", sous: "nombres", pages: ["une"] };

/** Ce que garde la réunion : le contenu, puis le nom, le niveau, le domaine et sa partie. */
function reunion(ici, laBas, ouverte = JSON.stringify(OUVERTE)) {
  const { contenu, rangement } = reunirLaFiche(
    ouverte,
    JSON.stringify({ ...OUVERTE, ...ici }),
    JSON.stringify({ ...OUVERTE, ...laBas })
  );
  return [contenu, rangement.nom, rangement.niveau, rangement.domaine, rangement.sous];
}

bloc("fiche sur deux postes : le contenu changé d'un seul côté est gardé, d'où qu'il vienne", () => {
  egal(reunion({}, {})[0], "ici", "rien n'a changé");
  egal(reunion({ pages: ["une", "deux"] }, {})[0], "ici");
  egal(reunion({}, { pages: ["une", "deux"] })[0], "laBas");
  egal(reunion({ pages: ["une", "deux"] }, { pages: ["une", "deux"] })[0], "ici", "le même changement : aucun double");
});

bloc("fiche sur deux postes : un élément dont seul l'identifiant a changé à la relecture est le même", () => {
  const pages = id => [{ elements: [{ id, type: "figure", x: 70 }] }],
    ouverte = JSON.stringify({ ...OUVERTE, pages: pages("nouvelElement17") });
  egal(reunion({ pages: ["une"] }, { pages: pages("e18") }, ouverte)[0], "ici");
});

bloc("fiche sur deux postes : complétée des deux côtés, les deux versions sont gardées", () => {
  egal(reunion({ pages: ["une", "deux"] }, { pages: ["une", "trois"] })[0], "lesDeux");
  egal(reunion({ pages: ["une", "deux"] }, { pages: [] })[0], "lesDeux", "même vidée là-bas");
  egal(reunion({ format: "a4" }, { note: "Corrigé : 12" })[0], "lesDeux", "le format et la note comptent");
});

bloc("fiche sur deux postes : le nom et le rangement ne font jamais de double", () => {
  egal(reunion({}, { nom: "Dix par dix", niveau: "CE1" }), ["ici", "Dix par dix", "CE1", "ma", "nombres"]);
  egal(reunion({ nom: "D'ici" }, { nom: "De là-bas" })[1], "D'ici", "changé des deux côtés : celui d'ici");
  egal(reunion({ niveau: "CP" }, { niveau: undefined }).slice(2, 3), ["CP"]);
  egal(
    reunion({ domaine: "fr", sous: undefined }, { sous: "calcul" }).slice(3),
    ["fr", undefined],
    "domaine et partie"
  );
  egal(reunion({ pages: [] }, { domaine: undefined, sous: undefined }).slice(3), [undefined, undefined], "à classer");
});

bloc("fiche sur deux postes : sans repère de la fiche ouverte, dans le doute, les deux versions", () => {
  egal(reunion({ pages: ["une", "deux"] }, {}, "")[0], "lesDeux", "repère absent");
  egal(reunion({ pages: ["une", "deux"] }, {}, '{"niv": "CP", "pages": [{"els": []}]}')[0], "lesDeux", "ancien format");
  egal(reunion({}, {}, "")[0], "ici", "les deux versions disent la même chose");
});
