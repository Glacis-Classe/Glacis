// couvre: atelier/atelier-fiches.js atelier/atelier-fiches-deux-postes.js atelier/atelier-gestes.js
/* Une fiche de l'Atelier relue du dossier : l'icône aimantée à une consigne la suit toujours, même quand la relecture change
   les identifiants, et la fiche ne se dit pas « modifiée » pour autant. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { repereRelu, reunirLaFiche } from "../../src/atelier/atelier-fiches-deux-postes.js";
import "../../src/atelier/atelier-dessins.js";
import "../../src/atelier/atelier-fiches.js";
import "../../src/atelier/atelier-geometrie.js";
import { Atelier } from "../../src/atelier/atelier.js";

const CONSIGNE = { type: "consigne", x: 20, y: 30, w: 100, h: 8, taille: 14, texte: "Lis." };

/** Une icône posée là où l'aimant la met : à gauche de sa consigne. */
function iconeDe(consigne, attache, plus = {}) {
  const icone = { type: "icone", i: "lis", w: 6, h: 6, attache, ...plus };
  return { ...icone, ...Atelier.ancre(consigne, icone) };
}

/** Une fiche d'une page. */
const ficheDe = (...elements) => ({ id: "f1", nom: "Lire", format: "a5", grille: true, pages: [{ elements }] });

/** Pour chaque icône de la fiche relue : le texte de la consigne qu'elle suit, sinon rien. */
function consignesSuivies(fiche) {
  return Atelier.fichePropre(fiche).pages.flatMap(({ elements }) =>
    elements
      .filter(({ type }) => type === "icone")
      .map(icone => elements.find(({ id }) => id === icone.attache)?.texte ?? null)
  );
}

bloc("fiche relue : une icône suit sa consigne, même si la relecture lui donne un autre identifiant", () => {
  const autre = { ...CONSIGNE, id: "nouvelElement14", y: 60, texte: "Écris." };
  const fiche = ficheDe(
    { ...CONSIGNE, id: "nouvelElement12" },
    iconeDe(CONSIGNE, "nouvelElement12", { id: "nouvelElement13" }),
    autre,
    iconeDe(autre, "nouvelElement14", { id: "nouvelElement15" })
  );
  egal(consignesSuivies(fiche), ["Lis.", "Écris."]);
  egal(fiche.pages[0].elements[1].attache, "nouvelElement12", "la fiche du dossier n'est pas touchée");
});

bloc("fiche relue : deux éléments qui ont le même identifiant sur deux pages gardent chacun leur icône", () => {
  const autre = { ...CONSIGNE, texte: "Écris." };
  const fiche = ficheDe({ ...CONSIGNE, id: "nouvelElement2" }, iconeDe(CONSIGNE, "nouvelElement2"));
  fiche.pages.push({ elements: [{ ...autre, id: "nouvelElement2" }, iconeDe(autre, "nouvelElement2")] });
  egal(consignesSuivies(fiche), ["Lis.", "Écris."]);
});

bloc("fiche relue : une icône déjà séparée de sa consigne la retrouve là où l'aimant l'avait posée", () => {
  // ce que « Mes fiches » a déjà réécrit : les identifiants neufs, l'aimant resté sur l'ancien
  egal(consignesSuivies(ficheDe({ ...CONSIGNE, id: "e7" }, iconeDe(CONSIGNE, "nouvelElement12", { id: "e8" }))), [
    "Lis.",
  ]);
  const glissee = { ...iconeDe(CONSIGNE, "nouvelElement12", { id: "e8" }), x: 90, y: 90 };
  const relue = Atelier.fichePropre(ficheDe({ ...CONSIGNE, id: "e7" }, glissee));
  vrai(
    !("attache" in relue.pages[0].elements[1]),
    "posée ailleurs : elle ne suit personne, et la fiche ne le croit plus"
  );
});

bloc("fiche relue : relire deux fois ne change plus rien, la fiche se dit « enregistrée »", () => {
  const fiche = ficheDe(
      { ...CONSIGNE, id: "nouvelElement12" },
      iconeDe(CONSIGNE, "nouvelElement12", { id: "nouvelElement13" })
    ),
    ouverte = Atelier.ficheAOuvrir(fiche),
    rouverte = Atelier.ficheAOuvrir(ouverte);
  egal(Atelier.signature(rouverte), Atelier.signature(ouverte));
  const apresDessin = structuredClone(ouverte);
  Atelier.suivre(apresDessin.pages[0].elements);
  egal(Atelier.signature(apresDessin), Atelier.signature(ouverte), "le premier dessin ne la change pas");
});

bloc("brouillon d'avant : l'identifiant de la consigne suivie ne fait pas une seconde version", () => {
  const fiche = ficheDe({ ...CONSIGNE, id: "e1" }, iconeDe(CONSIGNE, "e1", { id: "e2" })),
    empreinte = Atelier.signature(fiche),
    dAvant = empreinte.replace('"attache":true', '"attache":"nouvelElement12"');
  vrai(dAvant !== empreinte, "l'empreinte retient que l'icône est aimantée");
  egal(repereRelu(dAvant), empreinte, "la fiche rouverte se dit « enregistrée »");
  egal(reunirLaFiche(repereRelu(dAvant), empreinte, empreinte).contenu, "ici");
  delete fiche.pages[0].elements[1].attache;
  vrai(Atelier.signature(fiche) !== empreinte, "détachée : la fiche a changé");
});
