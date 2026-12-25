// couvre: journee/journee-faites.js journee/rapport.js journee/deroule.js journee/edt-modele.js
// couvre: journee/lecture-cahier-journal.js journee/cahier-journal.js preparer/fiches-preparation.js preparer/annuler.js
/* Cahier journal : le bilan d'une activité (noté, corrigé, effacé), l'activité en cours, les rapports du jour et de la
   semaine, les jours préparés et leurs identifiants, les dates écrites librement dans un cahier Word, et les fiches de
   préparation liées à une activité. Une journée fictive de quatre créneaux, un jeudi. */
import { Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { CAL_DEFAUT, dateDuTexte } from "../../src/calendrier/calendrier.js";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { Deroule } from "../../src/journee/deroule.js";
import "../../src/calendrier/calendrier-vue.js"; // redessiné après chaque changement de plan
import "../../src/journee/cahier-journal.js";
import {
  assurerIdsCreneaux,
  autresNiveaux,
  creneaux,
  EdtDonnees,
  pisteNiveau,
  planDuJour,
} from "../../src/journee/edt-modele.js";
import { JourneeFaites } from "../../src/journee/journee-faites.js";
import { CJD, cjLireTableau, cjTesterJour } from "../../src/journee/lecture-cahier-journal.js";
import { hhmm, mdVersHtml, Rapport } from "../../src/journee/rapport.js";
import { Annuler } from "../../src/preparer/annuler.js";
import { FichesPrep } from "../../src/preparer/fiches-preparation.js";

EdtDonnees.declarerHistorique(Annuler); // comme preparer/ma-journee.js dans la page
const JEUDI = dateDuTexte("2026-11-05"),
  A_10H20 = new Date("2026-11-05T10:20");
/** Un créneau : identifiant, titre, heures, matière. */
const creneau = (id, titre, debut, fin, type = "francais", reste = {}) => ({ id, titre, debut, fin, type, ...reste });
const PLAN = [
  creneau("a", "Lecture", "08:30", "09:30", "francais", { contenu: "Le son | ou" }),
  creneau("b", "Calcul", "09:30", "10:15", "maths"),
  creneau("r", "Récréation", "10:15", "10:30", "pause"),
  creneau("c", "Dictée", "10:30", "11:30"),
];
/** Repart d'une classe de CP dont le jeudi suit ce plan, sans aucun jour préparé.
 *  @param {object} [donnees] ce que le test change : edt, cahier (le cahier journal), jour (le fichier du 5 novembre), eleves */
function classe({ edt = {}, cahier = {}, jour = {}, eleves = {} } = {}) {
  Store.retablir({
    dir: null,
    connus: {},
    memoire: {
      cal: structuredClone(CAL_DEFAUT),
      prefs: {},
      eleves: { liste: ["Alice", "Bruno"], ...eleves },
      edt: { jours: { jeudi: structuredClone(PLAN) }, ...edt },
      fiches: { fiches: [] },
      "jour:2026-11-05": { date: "2026-11-05", absents: [], ...jour },
    },
  });
  Store.memoire.cj = { jours: {}, imports: {}, bilans: {}, ...cahier };
}

bloc("bilan : un statut remplacé garde la note, un statut effacé aussi ; sans note, l'entrée disparaît", () => {
  const suivi = { journal: [] };
  Deroule.noter(suivi, 0, PLAN[0], "partiel", { note: "finir la page" });
  egal(suivi.journal, [
    { i: 0, id: "a", titre: "Lecture", prevu: "8 h 30 – 9 h 30", statut: "partiel", note: "finir la page" },
  ]);
  Deroule.noter(suivi, 0, PLAN[0], "fait");
  egal([suivi.journal.length, suivi.journal[0].statut, suivi.journal[0].note], [1, "fait", "finir la page"]);
  Deroule.noter(suivi, 0, PLAN[0], null);
  egal(suivi.journal, [{ i: 0, id: "a", titre: "Lecture", prevu: "8 h 30 – 9 h 30", note: "finir la page" }]);
  Deroule.noter(suivi, 1, PLAN[1], "fait");
  Deroule.noter(suivi, 1, PLAN[1], null);
  egal(suivi.journal.length, 1, "Calcul : ni statut ni note");
  Deroule.noter(suivi, 3, PLAN[0], "nonfait");
  egal([suivi.journal.length, suivi.journal[0].i], [1, 3], "activité déplacée : la même entrée, à son nouveau rang");
});

bloc("activité en cours : suivie par son identifiant, puis par son rang ; une pause finie est sautée", () => {
  const depuis = "2026-11-05T09:30:00";
  const resoudre = (pointeur, plan = PLAN, date = A_10H20) => Deroule.resoudre(pointeur, plan, date);
  egal(resoudre({ i: 0, id: "b", titre: "Calcul", depuis }), { i: 1, debut: new Date(depuis) }, "l'identifiant");
  egal(resoudre({ i: 0, titre: "Calcul", depuis }).i, 1, "le titre, si le rang porte une autre activité");
  egal(resoudre({ i: 1, titre: "Musique", id: "z" }), null, "retirée du plan");
  egal(resoudre({ fin: true }), { i: 4, debut: null });
  egal([resoudre(null), resoudre({ i: 0 }, [])], [null, null]);
  egal(resoudre({ i: 2, id: "r" }).i, 2, "en pleine récréation");
  egal(resoudre({ i: 2, id: "r" }, PLAN, new Date("2026-11-05T10:40")), {
    i: 3,
    debut: new Date("2026-11-05T10:30"),
  });
});

bloc("activité validée : la suivante sans statut, l'ancienne gardée pour revenir en arrière", () => {
  const suivi = { journal: [{ i: 1, id: "b", titre: "Calcul", statut: "fait" }] };
  egal(Deroule.apres(suivi, PLAN, 0), 2, "Calcul est déjà fait : la récréation");
  Deroule.pointer(suivi, PLAN, 0, new Date("2026-11-05T08:30:00Z"));
  egal(suivi.enCours, { i: 0, id: "a", titre: "Lecture", depuis: "2026-11-05T08:30:00.000Z" });
  Deroule.pointer(suivi, PLAN, 4, new Date("2026-11-05T11:30:00Z"));
  egal(suivi.enCours, {
    fin: true,
    depuis: "2026-11-05T11:30:00.000Z",
    avant: { i: 0, id: "a", titre: "Lecture", depuis: "2026-11-05T08:30:00.000Z" },
  });
});

const BILAN_DU_JEUDI = {
  absents: ["Bruno"],
  messageRemplacant: "Tout va bien",
  deroule: {
    journal: [
      { i: 0, id: "a", titre: "Lecture", statut: "partiel", note: "finir\nla page", noteRemplacant: "lu à deux" },
      { i: 1, id: "b", titre: "Calcul", statut: "fait", debut: "2026-11-05T09:35:00", fin: "2026-11-05T10:12:00" },
    ],
  },
};

bloc(
  "rapport du jour : chaque activité une fois, comptes justes, tableau intact malgré « | » et les retours",
  async () => {
    classe({ jour: BILAN_DU_JEUDI });
    const lignes = (await JourneeFaites.texte(JEUDI)).split("\n");
    egal(lignes[0], "# Rapport du jeudi 5 novembre 2026");
    egal(lignes[4], "Plan suivi : emploi du temps type · 1 absent");
    egal(lignes[6], "Bilan : 1 activité faite sur 3 · 1 en partie · 1 non cochée.");
    egal(
      lignes.filter(ligne => /^\| \d/.test(ligne)),
      [
        "| 8 h 30 – 9 h 30 | Lecture | Le son / ou | ½ Faite en partie |  | finir la page / Remplaçant : lu à deux |",
        "| 9 h 30 – 10 h 15 | Calcul |  | ✓ Faite | 9 h 35 – 10 h 12 |  |",
        "| 10 h 30 – 11 h 30 | Dictée |  | ? non cochée |  |  |",
      ]
    );
    vrai(!lignes.join().includes("Récréation"), "une pause ne se coche pas");
    vrai(lignes.includes("- Lecture : Le son | ou"), "à reprendre");
    vrai(lignes.includes("Message du remplaçant : Tout va bien"));
  }
);

bloc("rapport du jour : un jour sans bilan ni plan reste lisible ; sans dossier, rien n'est écrit", async () => {
  classe({ edt: { jours: {} } });
  const texte = await JourneeFaites.texte(JEUDI);
  vrai(texte.includes("Bilan : 0 activité faite sur 0."));
  egal([await JourneeFaites.ecrire(JEUDI), await Rapport.ecrire(JEUDI)], [false, false]);
  egal(JourneeFaites.nomFichier(JEUDI), "rapports/rapport-du-2026-11-05.md");
});

bloc("rapport de la semaine : jours de classe seulement, à reprendre, bilan de l'enseignant, comptes", async () => {
  classe({ jour: BILAN_DU_JEUDI, cahier: { bilans: { "2026-11-02": "Bonne semaine" } } });
  const texte = await Rapport.texte(dateDuTexte("2026-11-02")),
    titres = texte.split("\n").filter(ligne => ligne.startsWith("## "));
  egal(titres, [
    "## Lundi 2 novembre 2026",
    "## Mardi 3 novembre 2026",
    "## Jeudi 5 novembre 2026",
    "## Vendredi 6 novembre 2026",
    "## À reprendre",
    "## Bilan de l'enseignant",
  ]);
  vrai(
    texte.includes("- Jeudi · Lecture (faite en partie) : Le son | ou — finir\nla page / Remplaçant : lu à deux"),
    "à reprendre"
  );
  vrai(texte.includes("Bonne semaine"));
  vrai(texte.includes("Activités faites : 1 sur 3 · en partie : 1 · non renseignées : 1."), texte.slice(-120));
  egal([hhmm(""), hhmm("2026-11-05T09:05:00")], ["", "9 h 05"]);
});

bloc("rapport affiché : le texte écrit par l'enseignant reste du texte", () => {
  const rendu = String(mdVersHtml("# Titre\n- <img src=x>\n| A | B |\n|---|---|\n| <b> | 2 |\n\nFin"));
  egal(
    rendu,
    '<h2>Titre</h2><div class="puceRapport">• &lt;img src=x&gt;</div><table><tr><th>A</th><th>B</th></tr>' +
      "<tr><td>&lt;b&gt;</td><td>2</td></tr></table><p>Fin</p>"
  );
});

bloc("identifiants : chaque créneau et chaque période sans identifiant en reçoit un, une seule fois", () => {
  const sans = titre => ({ titre, debut: "08:30", fin: "09:00", type: "maths" });
  classe({
    edt: {
      jours: { lundi: [sans("Calcul"), creneau("a", "Lecture", "09:00", "10:00")] },
      variantes: [{ nom: "Fête", du: "2026-12-01", au: "2026-12-02", jour: "tous", creneaux: [sans("Chorale")] }],
    },
    cahier: { jours: { "2026-11-05": { plan: [sans("Dictée")], source: "test" }, "2026-11-06": {} } },
  });
  egal(assurerIdsCreneaux(), 2, "l'emploi du temps et le cahier journal");
  const { jours, variantes } = Store.get("edt");
  vrai(jours.lundi[0].id && variantes[0].id && variantes[0].creneaux[0].id, "complétés");
  egal(jours.lundi[1].id, "a", "celui qui en avait un le garde");
  vrai(Store.get("cj").jours["2026-11-05"].plan[0].id);
  egal(assurerIdsCreneaux(), 0, "rien à refaire");
});

bloc("emploi du temps changé : un jour qui a un bilan garde le plan suivi, les autres suivent le nouveau", async () => {
  classe({ jour: BILAN_DU_JEUDI });
  Store.memoire["jour:2026-10-15"] = { deroule: { journal: [] } }; // un jeudi passé, sans bilan
  const avant = EdtDonnees.avantChangement([dateDuTexte("2026-10-15"), dateDuTexte("2026-11-12")]);
  egal(Object.keys(avant).sort(), ["2026-10-15", "2026-11-05"], "jamais un jour à venir");
  EdtDonnees.ecrireEdt({ jours: { jeudi: [creneau("n", "Musique", "08:30", "09:30", "musique")] } });
  egal(await EdtDonnees.figer(avant, "avant import"), { n: 1, ajd: true });
  egal(
    creneaux(JEUDI).map(activite => activite.titre),
    PLAN.map(activite => activite.titre)
  );
  egal(planDuJour(JEUDI).source, "avant import");
  egal(creneaux(dateDuTexte("2026-10-15"))[0].titre, "Musique");
  egal(await EdtDonnees.figer(EdtDonnees.avantChangement(), "rien"), { n: 0, ajd: false }, "aucun changement");
});

bloc("cours double : chaque niveau voit ses activités et celles de la classe qu'elles ne recouvrent pas", () => {
  classe({
    eleves: { niveaux: ["CP", "CE1"] },
    edt: {
      jours: {
        jeudi: [
          creneau("a", "Lecture", "08:30", "09:30", "francais", {
            variantesParNiveau: { CE1: { titre: "Grammaire" } },
          }),
          creneau("b", "Calcul CP", "09:30", "10:15", "maths", { niveau: "CP" }),
          creneau("c", "Mesures", "09:30", "10:00", "maths", { niveau: "CE1" }),
          creneau("d", "Chorale", "10:30", "11:30", "musique"),
        ],
      },
    },
  });
  const titres = niveau => pisteNiveau(JEUDI, niveau).map(activite => activite.titre);
  egal(titres("CP"), ["Lecture", "Calcul CP", "Chorale"]);
  egal(titres("CE1"), ["Grammaire", "Mesures", "Chorale"]);
  egal(
    autresNiveaux(JEUDI, "09:45", "10:15").map(autre => [autre.niveau, autre.creneaux.map(activite => activite.id)]),
    [["CE1", ["c"]]]
  );
  egal(autresNiveaux(JEUDI, "10:00", "10:15"), [], "Mesures finit quand la plage commence");
});

bloc("dates écrites librement : jour, mois abrégé, année absente ou sur deux chiffres", () => {
  const iso = date => date && date.toLocaleDateString("sv-SE"),
    lire = (texte, ref = JEUDI) => iso(CJD.jour(texte, ref));
  egal(lire("Lundi 2 novembre 2026"), "2026-11-02");
  egal(lire("LUNDI 2 nov."), "2026-11-02");
  egal(lire("Lundi 02/11"), "2026-11-02");
  egal(lire("Vendredi 1er janvier"), "2027-01-01", "l'année la plus proche");
  egal(lire("Jeudi 3-12-26"), "2026-12-03");
  egal(lire("Mardi"), "2026-11-03", "le jour seul : dans la semaine connue");
  egal(lire("Mardi :", null), null, "sans semaine connue");
  egal(lire("Lundi matin : lecture"), null, "ce n'est pas un titre de jour");
  egal(lire("Le lundi 2 novembre"), null);
  egal(iso(CJD.date("cahier-2026-11-02.docx")), "2026-11-02");
  egal([CJD.date("sans date"), CJD.date(null), CJD.date("le 5/13")], [null, null, null]);
  egal(["décembre", "déc", "juil", "ju", "lundi"].map(CJD.mois, CJD), [11, 11, 6, -1, -1]);
});

/* un tableau Word réduit à ce que la lecture emploie : une cellule est une liste de paragraphes */
const noeudTexte = texte => ({
  localName: "p",
  querySelectorAll: () => [{ localName: "t", textContent: texte }],
});
/** Une case de tableau Word : un paragraphe par ligne. */
const cellule = texte => {
  const lignes = texte.split("\n").map(noeudTexte);
  return {
    localName: "tc",
    getElementsByTagNameNS: () => lignes,
    querySelectorAll: () => [{ localName: "t", textContent: texte }],
  };
};
const tableau = lignes => ({
  children: lignes.map(textes => ({ localName: "tr", children: textes.map(cellule) })),
});

bloc("tableau d'un cahier Word : colonnes reconnues par leur titre, jour dans le tableau, niveaux", () => {
  classe({ eleves: { niveaux: ["CP", "CE1"] } });
  const etat = { ref: null, jours: {}, avecHeures: new Set(), courant: null };
  egal(cjTesterJour(etat, "Semaine du 2 novembre 2026"), false);
  cjLireTableau(
    etat,
    tableau([
      ["Jeudi"],
      ["Niveau", "Activité", "Horaires", "Objectif", "Matériel"],
      ["", "Lecture\nLe son ou", "8h30 - 9 h", "Lire des syllabes", "Ardoise"],
      ["CE1", "Mesures", "9:00-9:30", "", ""],
      ["", "∥ Jardin", "", "", ""],
      ["", "", "10h", "", ""],
    ])
  );
  egal(Object.keys(etat.jours), ["2026-11-05"]);
  const [lecture, mesures, jardin, ...reste] = etat.jours["2026-11-05"];
  egal(reste, [], "une ligne sans titre n'est pas une activité");
  egal([lecture.debut, lecture.fin, lecture.titre, lecture.detail], ["08:30", "09:00", "Lecture", "Le son ou"]);
  egal([lecture.contenu, lecture.materiel, lecture.type], ["Lire des syllabes", "Ardoise", "francais"]);
  egal([mesures.niveau, mesures.debut, mesures.fin], ["CE1", "09:00", "09:30"]);
  egal([jardin.titre, jardin.parallele, jardin.debut], ["Jardin", true, ""]);
  egal([...etat.avecHeures], ["2026-11-05"]);
  const sansJour = { ref: null, jours: {}, avecHeures: new Set(), courant: null };
  cjLireTableau(sansJour, tableau([["8h30", "Lecture", "", "", ""]]));
  egal(sansJour.jours, {}, "aucun jour connu : rien n'est rangé au hasard");
});

bloc("fiche de préparation : liée, remplacée, copiée, puis supprimée avec tous ses liens", async () => {
  classe();
  const fiche = FichesPrep.enregistrer(
      FichesPrep.nouvelle({ titre: "Le son ou", phases: [{ duree: "10" }, { duree: 15 }, { duree: "" }] })
    ),
    autre = FichesPrep.enregistrer(FichesPrep.nouvelle({ titre: "Dictée" }));
  egal(FichesPrep.total(fiche), 25);
  const lecture = rang => ({ quoi: "jour", date: "2026-11-05", i: rang, activite: creneaux(JEUDI)[rang] });
  egal(await FichesPrep.lier(autre, lecture(0)), true);
  egal(await FichesPrep.lier(fiche, lecture(0)), true);
  egal(FichesPrep.deActivite(creneaux(JEUDI)[0]).titre, "Le son ou", "une seule fiche par activité");
  egal(FichesPrep.usages(autre.id), []);
  await FichesPrep.lier(fiche, { quoi: "type", jour: "jeudi", i: 1, activite: PLAN[1] });
  egal(FichesPrep.usages(fiche.id).map(FichesPrep.usageTexte), ["Jeudi 5 novembre · Lecture", "Chaque jeudi · Calcul"]);
  egal(Annuler.pile.length, 3, "chaque lien s'annule");

  const copie = FichesPrep.dupliquer(fiche.id);
  egal([copie.titre, FichesPrep.usages(copie.id)], ["Le son ou (copie)", []]);
  vrai(copie.id !== fiche.id && copie.phases[0].id !== fiche.phases[0].id, "identifiants neufs");

  Dialogue.confirmer = async () => false;
  egal(await FichesPrep.supprimer(fiche.id), false);
  Dialogue.confirmer = async () => true;
  egal(await FichesPrep.supprimer(fiche.id), true);
  egal([FichesPrep.trouver(fiche.id), FichesPrep.usages(fiche.id)], [null, []]);
  egal(FichesPrep.liste().length, 2, "les autres fiches restent");
  egal([await FichesPrep.supprimer("absente"), FichesPrep.dupliquer("absente")], [false, null]);
});
