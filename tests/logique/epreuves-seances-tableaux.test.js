// couvre: tableaux/pages-enregistrees.js coeur/ranger-sans-remplacer.js
/* Les séances des Tableaux, un fichier chacune, écrites sans passer par la mémoire de Store : les mêmes pannes que les autres
   données. Deux postes proposent le même nom de séance le même jour ; la fenêtre du nom reste ouverte pendant que l'autre
   poste travaille ; le courant est coupé ; le disque refuse. Une séance enregistrée s'ouvre telle quelle, ou n'existe pas. */
import { Store, allumerGlacis, couperPartout, messages, photo, surveiller, unDossier } from "./dossier-a-pannes.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { Prefs } from "../../src/coeur/preferences.js";
import { PagesTab } from "../../src/tableaux/pages-enregistrees.js";
import { Tableau } from "../../src/tableaux/tableaux.js";

const DOSSIER = "documents/tableaux/";
/** Ce que l'autre poste fait pendant que la fenêtre est ouverte ici, et ce qui est affiché au tableau. */
let pendantLaFenetre, affiche, ouvert;

const donneesDuTableau = PagesTab.donnees; // les vraies ; les autres essais n'ont pas de tableau à l'écran
PagesTab.rendre = () => {};
PagesTab.donnees = () => ({ version: 1, type: "blanc", prefs: { type: "blanc" }, texte: affiche });
Tableau.restaurer = donnees => (ouvert = donnees.texte);
Dialogue.confirmer = async () => {
  await pendantLaFenetre();
  return true;
};
/** Répond à la fenêtre d'une séance, après ce que l'autre poste fait entre-temps. */
const repondre = reponse =>
  (PagesTab.fenetre = async ({ nom, couleur }) => {
    await pendantLaFenetre();
    return { nom, couleur, action: "ok", ...reponse };
  });

/** Un dossier où ces séances sont enregistrées : nom → ce que montre le tableau. @param {Record<string, string>} seances */
function avecDesSeances(seances) {
  const noms = Object.keys(seances);
  return unDossier({
    "reglages/preferences.json": {
      tableauPages: noms.map(nom => ({
        id: "p-" + nom,
        nom,
        couleur: "#0f8a8a",
        type: "blanc",
        fichier: nom + ".tableau.json",
      })),
    },
    ...Object.fromEntries(noms.map(nom => [DOSSIER + nom + ".tableau.json", { type: "blanc", texte: seances[nom] }])),
  });
}

/** Ouvre Glacis sur ce dossier, un tableau blanc affiché. */
async function ouvrirLaClasse(dossier) {
  pendantLaFenetre = () => {};
  affiche = "mon tableau";
  egal(await allumerGlacis(dossier), undefined, "le dossier s'ouvre");
  Prefs.ecrire({ tableau: { type: "blanc" } });
  PagesTab.seancesRetrouvees = false;
  await PagesTab.retrouver();
  await Store.vider();
  messages.length = 0;
}

/** Ce que montre chaque séance du menu quand on l'ouvre (null : elle ne s'ouvre pas). */
async function seancesOuvertes() {
  const montrees = {};
  for (const { id, nom, fichier } of PagesTab.liste()) {
    ouvert = null;
    await PagesTab.ouvrir(id);
    montrees[nom === fichier.replace(".tableau.json", "") ? nom : `${nom}, ${fichier}`] = ouvert;
  }
  return montrees;
}

/** L'autre poste enregistre une séance : son fichier, et la liste des préférences relue ici. */
async function lAutrePosteEnregistre(dossier, nom, texte) {
  dossier.poser(DOSSIER + nom + ".tableau.json", JSON.stringify({ type: "blanc", texte }));
  Prefs.ecrire({
    tableauPages: [
      ...(Prefs.lire().tableauPages || []),
      { id: "p-autre-" + nom, nom, couleur: "#0f8a8a", type: "blanc", fichier: nom + ".tableau.json" },
    ],
  });
}

bloc("même nom de séance sur deux postes : aucune ne remplace l'autre", async () => {
  const dossier = avecDesSeances({ Lundi: "lundi" });
  await ouvrirLaClasse(dossier);
  // le fichier de l'autre poste est arrivé dans le dossier, sa liste pas encore
  dossier.poser(
    DOSSIER + "BLANC 28 décembre.tableau.json",
    JSON.stringify({ type: "blanc", texte: "celui de l'école" })
  );
  repondre({ nom: "Blanc 28 décembre" });
  await PagesTab.enregistrer();
  const fichiers = await photo(dossier);
  egal(
    JSON.parse(fichiers[DOSSIER + "BLANC 28 décembre.tableau.json"]).texte,
    "celui de l'école",
    "il n'est pas remplacé"
  );
  egal(
    await seancesOuvertes(),
    { Lundi: "lundi", "Blanc 28 décembre, Blanc 28 décembre (2).tableau.json": "mon tableau" },
    "la mienne est à côté"
  );
});

bloc("la liste de l'autre poste est arrivée avant son fichier : son nom est déjà pris", async () => {
  const dossier = avecDesSeances({ Lundi: "lundi" });
  await ouvrirLaClasse(dossier);
  dossier.retirer(DOSSIER + "Lundi.tableau.json"); // annoncée par la liste, pas encore apportée
  repondre({ nom: "Lundi" });
  await PagesTab.enregistrer();
  dossier.poser(DOSSIER + "Lundi.tableau.json", JSON.stringify({ type: "blanc", texte: "lundi" }));
  egal(await seancesOuvertes(), { Lundi: "lundi", "Lundi, Lundi (2).tableau.json": "mon tableau" });
});

bloc("fenêtre ouverte pendant que l'autre poste enregistre ou supprime : sa liste n'est pas défaite", async () => {
  const dossier = avecDesSeances({ Lundi: "lundi", Mardi: "mardi" });
  /** Pendant la fenêtre : une séance de plus, et « Lundi » supprimée. */
  const ailleurs = async () => {
    await lAutrePosteEnregistre(dossier, "École", "école");
    Prefs.ecrire({ tableauPages: Prefs.lire().tableauPages.filter(({ nom }) => nom !== "Lundi") });
    dossier.retirer(DOSSIER + "Lundi.tableau.json");
  };
  await ouvrirLaClasse(dossier);
  pendantLaFenetre = ailleurs;
  repondre({ nom: "Maison" });
  await PagesTab.enregistrer();
  egal(await seancesOuvertes(), { Mardi: "mardi", École: "école", Maison: "mon tableau" }, "enregistrer");

  await ouvrirLaClasse(avecDesSeances({ Lundi: "lundi", Mardi: "mardi" }));
  pendantLaFenetre = () => Prefs.ecrire({ tableauPages: PagesTab.liste().filter(({ nom }) => nom !== "Lundi") });
  repondre({ nom: "Lundi matin", action: "rem" });
  await PagesTab.modifier("p-Lundi");
  egal(Object.keys(await seancesOuvertes()), ["Mardi"], "une séance supprimée là-bas ne revient pas");
  vrai(messages.at(-1).includes("supprimée sur un autre poste"), "et c'est dit : " + messages);

  const troisieme = avecDesSeances({ Lundi: "lundi", Mardi: "mardi" });
  await ouvrirLaClasse(troisieme);
  pendantLaFenetre = () => lAutrePosteEnregistre(troisieme, "École", "école");
  repondre({ nom: "Lundi matin" });
  await PagesTab.modifier("p-Lundi");
  await PagesTab.supprimer("p-Mardi");
  egal(
    await seancesOuvertes(),
    { "Lundi matin, Lundi.tableau.json": "lundi", École: "école" },
    "renommer puis supprimer ne touchent que leur séance"
  );
});

bloc("courant coupé pendant un enregistrement ou une suppression : la séance d'avant, ou celle d'après", async () => {
  const depart = () => avecDesSeances({ Lundi: "lundi" });
  /** Ouvre la classe après la coupure, et rend ce que montrent ses séances. */
  const auReveil = async dossier => {
    await ouvrirLaClasse(dossier);
    return seancesOuvertes();
  };
  await couperPartout({
    relacher: true,
    dossierDeDepart: depart,
    /** Enregistre « Maison ». */
    geste: async dossier => {
      await ouvrirLaClasse(dossier);
      repondre({ nom: "Maison" });
      await PagesTab.enregistrer();
      await Store.vider();
    },
    /** « Maison » s'ouvre telle quelle, ou n'existe pas. */
    constater: async (dossier, coupure) => {
      const { Lundi, Maison = "mon tableau", ...reste } = await auReveil(dossier);
      egal([Lundi, Maison, reste], ["lundi", "mon tableau", {}], coupure);
    },
  });
  await couperPartout({
    relacher: true,
    dossierDeDepart: depart,
    /** Supprime « Lundi ». */
    geste: async dossier => {
      await ouvrirLaClasse(dossier);
      await PagesTab.supprimer("p-Lundi");
      await Store.vider();
    },
    /** « Lundi » s'ouvre encore, ou elle a disparu du menu. */
    constater: async (dossier, coupure) => {
      const { Lundi = "lundi", ...reste } = await auReveil(dossier);
      egal([Lundi, reste], ["lundi", {}], coupure);
    },
  });
});

bloc("fichier tenu ou disque plein : la séance reste, et Glacis dit pourquoi", async () => {
  const vraiDossier = avecDesSeances({ Lundi: "lundi" }),
    panne = { regle: () => undefined };
  await ouvrirLaClasse(surveiller(vraiDossier, acces => panne.regle(acces)).dossier);
  const refuser = (geste, erreur) => {
    panne.regle = acces => acces.geste === geste && acces.chemin.startsWith(DOSSIER) && new DOMException("non", erreur);
    messages.length = 0;
  };
  refuser("retirer", "NoModificationAllowedError");
  await PagesTab.supprimer("p-Lundi");
  egal(Object.keys(await seancesOuvertes()), ["Lundi"], "elle est toujours dans le menu");
  vrai(messages.at(-1).includes("n'a pas pu être supprimée"), "refus d'effacer : " + messages);
  refuser("remplir", "QuotaExceededError");
  repondre({ nom: "Maison" });
  await PagesTab.enregistrer();
  egal(
    PagesTab.liste().map(({ nom }) => nom),
    ["Lundi"],
    "rien n'est ajouté au menu"
  );
  vrai(messages.at(-1).includes("il n'y a plus de place"), "disque plein : " + messages);
  refuser("lire", "NotReadableError");
  await PagesTab.ouvrir("p-Lundi");
  vrai(messages.at(-1).includes("il ne se lit pas"), "fichier tenu : " + messages);
});

bloc("le même fichier retrouvé par deux postes n'est qu'une fois dans le menu", async () => {
  const dossier = avecDesSeances({ Lundi: "lundi" });
  await ouvrirLaClasse(dossier);
  Prefs.ecrire({ tableauPages: [...PagesTab.liste(), { ...PagesTab.liste()[0], id: "p-double" }] });
  egal(PagesTab.liste().length, 1, "une seule séance pour un fichier");
});

bloc("une séance copiée à la main dans le dossier rejoint le menu ; renommée, elle s'ouvre toujours", async () => {
  const dossier = avecDesSeances({ Lundi: "lundi" });
  dossier.poser(DOSSIER + "Mardi.tableau.json", JSON.stringify({ type: "blanc", texte: "mardi" }));
  await ouvrirLaClasse(dossier);
  egal(await seancesOuvertes(), { Lundi: "lundi", Mardi: "mardi" });
  repondre({ nom: "Mardi matin" });
  await PagesTab.modifier(PagesTab.liste().find(({ nom }) => nom === "Mardi").id);
  egal(await seancesOuvertes(), { Lundi: "lundi", "Mardi matin, Mardi.tableau.json": "mardi" });
});

bloc("tableau sans encre : la séance s'enregistre quand même ; avec de l'encre, elle y est", async () => {
  await ouvrirLaClasse(avecDesSeances({}));
  Tableau.etatCases = () => [];
  Tableau.calques = {};
  egal(donneesDuTableau.call(PagesTab).dessin, null);
  Tableau.calques = { blanc: { width: 0, toDataURL: () => "data:," } };
  egal(donneesDuTableau.call(PagesTab).dessin, null, "un calque jamais affiché n'a rien");
  Tableau.calques = { blanc: { width: 10, toDataURL: () => "data:image/png;base64,encre" } };
  egal(donneesDuTableau.call(PagesTab).dessin, "data:image/png;base64,encre");
});

bloc(
  "menu des séances : une date abîmée ne s'écrit pas ; une séance partie entre-temps ne se modifie pas",
  async () => {
    await ouvrirLaClasse(avecDesSeances({ Lundi: "a" }));
    const [seance] = PagesTab.liste(),
      [menu, fenetre] = [{}, { querySelectorAll: () => [] }];
    for (const [date, ecrite] of [
      ["2026-11-02T10:00:00.000Z", true],
      ["hier", false],
      [undefined, false],
    ]) {
      PagesTab.remplirMenu(menu, fenetre, [{ ...seance, date }], "blanc");
      const contenu = String(fenetre.innerHTML);
      egal([contenu.includes("novembre 2026"), /undefined|NaN/.test(contenu)], [ecrite, false], date);
    }
    let ouverte = false;
    PagesTab.fenetre = async () => void (ouverte = true);
    await PagesTab.modifier("p-partie");
    egal(ouverte, false, "aucune fenêtre pour une séance qui n'existe plus");
  }
);
