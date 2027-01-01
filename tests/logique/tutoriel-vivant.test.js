// couvre: accompagnement/tutoriel-vivant-reussite.js accompagnement/tutoriel-vivant-bulle.js accompagnement/tutoriel-vivant-parcours.js
/* Le tutoriel vivant : sa liste (classe-de-demonstration/tutoriel-vivant.json) se tient, un geste est reconnu quand ses
   preuves passent dans l'ordre, et une liste plus récente que la page ne la casse pas. Que chaque geste se fasse vraiment
   dans Glacis est vérifié dans le navigateur (tests/tutoriel_vivant.py). */
import "./page-glacis.mjs";
import fs from "node:fs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { bulleHtml, cransHtml } from "../../src/accompagnement/tutoriel-vivant-bulle.js";
import { nombreDeGestes, parcoursDeLaListe } from "../../src/accompagnement/tutoriel-vivant-parcours.js";
import {
  gestesConnus,
  gestesReussis,
  gesteSuivant,
  nouvelAvancement,
} from "../../src/accompagnement/tutoriel-vivant-reussite.js";
import { ICONES_ILLUSTREES } from "../../src/coeur/icones-illustrees.js";
import { ICONES } from "../../src/coeur/icones.js";

const RACINE = new URL("../../classe-de-demonstration/", import.meta.url),
  LISTE = JSON.parse(fs.readFileSync(new URL("tutoriel-vivant.json", RACINE), "utf8")),
  { jours, gestes, classeInventee } = LISTE,
  JOURS_DE_CLASSE = fs.readdirSync(new URL("semaine/", RACINE)),
  DEUX_NIVEAUX = fs.readdirSync(new URL("cours-double/", RACINE)),
  MERCREDI = "2026-11-11"; // férié : l'enseignant évalue chez lui, aucun fichier du jour

bloc(
  "la liste : la semaine, le mercredi férié et la classe à deux niveaux, dans l'ordre, chacun avec son heure et ses gestes",
  () => {
    egal(
      jours.map(jour => jour.date),
      [...JOURS_DE_CLASSE, MERCREDI, ...DEUX_NIVEAUX].sort()
    );
    for (const { date, heure, nom } of jours) {
      vrai(/^\d\d:\d\d$/.test(heure), `heure de ${nom} : ${heure}`);
      vrai(
        gestes.filter(geste => geste.jour === date).length >= (DEUX_NIVEAUX.includes(date) ? 2 : 3),
        `${nom} n'a presque rien à faire`
      );
    }
    const horloge = fs.readFileSync(new URL("../src/coeur/temps.js", RACINE), "utf8");
    vrai(
      horloge.includes(`"${jours[0].date}T${jours[0].heure}"`),
      "la classe ouvre à l'heure du premier jour (temps.js)"
    );
    const rangs = gestes.map(geste => jours.findIndex(jour => jour.date === geste.jour));
    egal(
      rangs,
      [...rangs].sort((premier, second) => premier - second),
      "les gestes suivent les jours"
    );
  }
);

/** Une liste de gestes se tient. @param {object[]} gestes */
function verifierLesGestes(gestes) {
  egal(new Set(gestes.map(geste => geste.id)).size, gestes.length, "deux gestes ont le même identifiant");
  egal(gestesConnus(gestes).length, gestes.length, "une preuve illisible");
  for (const [rang, geste] of gestes.entries()) {
    for (const cle of ["titre", "consigne", "decouverte"]) vrai(geste[cle], `${geste.id} : ${cle} manque`);
    vrai(ICONES[geste.icone], `${geste.id} : pictogramme « ${geste.icone} » inconnu`);
    vrai(ICONES_ILLUSTREES[geste.tuile], `${geste.id} : tuile « ${geste.tuile} » inconnue`);
    vrai(geste.pas.length && geste.pas.every(aide => aide.cible && aide.geste), `${geste.id} : une aide incomplète`);
    if (geste.apres)
      vrai(
        gestes.slice(0, rang).some(precedent => precedent.id === geste.apres),
        `${geste.id} attend un geste qui ne vient pas avant lui`
      );
  }
}
bloc("la liste : identifiants uniques, images connues, textes écrits, preuves lisibles", () => {
  verifierLesGestes(gestes);
  for (const ligne of classeInventee.lignes) vrai(ICONES[ligne.icone], `pictogramme « ${ligne.icone} » inconnu`);
});

bloc("le CM1-CM2 : ses gestes se tiennent, suivent ses jours, et aucun ne garde un mot du CP", () => {
  const parcoursDuCm = parcoursDeLaListe(LISTE, ["cm1-cm2"])[1],
    prenomsDuCp = JSON.parse(fs.readFileSync(new URL("dossier/reglages/eleves.json", RACINE), "utf8")).liste;
  egal(parcoursDuCm.gestes.length, LISTE.autresClasses[0].gestes.length, "une preuve illisible");
  verifierLesGestes(parcoursDuCm.gestes);
  const rangs = parcoursDuCm.gestes.map(geste => parcoursDuCm.jours.findIndex(jour => jour.date === geste.jour));
  vrai(!rangs.includes(-1), "un geste d'un jour que cette classe n'a pas");
  egal(
    rangs,
    [...rangs].sort((premier, second) => premier - second)
  );
  const textes = JSON.stringify(parcoursDuCm.gestes);
  for (const mot of [...prenomsDuCp, "« Valider CP »", "34 cubes", "Le vélo"])
    vrai(!textes.includes(mot), `« ${mot} » vient du CP`);
});

bloc("le nombre de gestes se compte : chaque classe annonce les siens", () => {
  egal(nombreDeGestes(gestes.slice(0, 3)), "Trois gestes");
  const parcours = parcoursDeLaListe(LISTE, ["cm1-cm2"]),
    choix = `${bulleHtml({ tutoriel: parcours[0], parcours, faits: new Set(), ecran: "accueil" })}`;
  for (const { accueil, gestes: siens } of parcours) {
    vrai(accueil.texte.startsWith(nombreDeGestes(siens)), accueil.texte);
    vrai(choix.includes(`<span>${nombreDeGestes(siens)}</span>`), "absent du choix de la classe");
  }
});

/* ---------- reconnaître un geste ---------- */
/** Un regard sur une page imaginaire : ce qui vient d'être touché, et combien d'éléments répondent à chaque sélecteur. */
const regard = (touches = [], presents = {}) => ({
  touche: selecteur => touches.includes(selecteur),
  compte: selecteur => presents[selecteur] ?? 0,
});
const idsReussis = (liste, avancement, page) => gestesReussis(liste, avancement, page).map(geste => geste.id);

bloc("un geste est réussi quand ses preuves passent dans l'ordre, un clic à la fois", () => {
  const liste = [{ id: "lier", reussite: [{ toucher: "#menu" }, { toucher: "#seance" }] }],
    avancement = nouvelAvancement();
  egal(idsReussis(liste, avancement, regard(["#seance"])), [], "la seconde preuve ne vaut rien sans la première");
  egal(idsReussis(liste, avancement, regard(["#menu", "#seance"])), [], "un clic ne prouve qu'une chose");
  egal(idsReussis(liste, avancement, regard(["#seance"])), ["lier"]);
  egal(idsReussis(liste, avancement, regard(["#menu"])), [], "déjà fait : plus compté");
});

bloc("« apparait » compte ce qui s'ajoute ensuite, pas ce qui était déjà là", () => {
  const liste = [{ id: "dizaine", reussite: [{ toucher: "#paquet" }, { apparait: ".barre" }] }],
    avancement = nouvelAvancement();
  egal(idsReussis(liste, avancement, regard(["#paquet"], { ".barre": 2 })), []);
  egal(idsReussis(liste, avancement, regard([], { ".barre": 2 })), []);
  egal(idsReussis(liste, avancement, regard([], { ".barre": 3 })), ["dizaine"]);
});

bloc("un geste qui en suit un autre l'attend, même si sa preuve se voit déjà", () => {
  const liste = [
      { id: "lier", reussite: [{ toucher: "#lien" }] },
      { id: "ouvrir", apres: "lier", reussite: [{ voir: "#tableau" }] },
    ],
    avancement = nouvelAvancement(),
    ouvert = { "#tableau": 1 };
  egal(idsReussis(liste, avancement, regard([], ouvert)), []);
  egal(idsReussis(liste, avancement, regard(["#lien"], ouvert)), ["lier"]);
  egal(idsReussis(liste, avancement, regard([], ouvert)), ["ouvrir"]);
});

bloc("une liste plus récente que la page : un geste d'une sorte inconnue reste caché", () => {
  const futurs = [{ id: "dit", reussite: [{ entendre: "bonjour" }] }, { id: "vide", reussite: [] }, gestes[0]];
  egal(
    gestesConnus(futurs).map(geste => geste.id),
    [gestes[0].id]
  );
});

bloc("le geste suivant est le prochain qui reste, en reprenant au début de la semaine", () => {
  const liste = ["a", "b", "c"].map(id => ({ id }));
  egal(gesteSuivant(liste, new Set(["b"]), "a").id, "c");
  egal(gesteSuivant(liste, new Set(["b", "c"]), "b").id, "a");
  egal(gesteSuivant(liste, new Set(["a", "b", "c"]), "c"), undefined);
});

/* ---------- ce qu'on lit ---------- */
bloc("la bulle : la classe inventée dès l'accueil, puis tous les tampons à la fin", () => {
  const faits = new Set(gestes.map(geste => geste.id)),
    etat = { tutoriel: LISTE, parcours: [LISTE], faits, enCours: gestes[0], aide: "", guide: true, liste: false },
    accueil = `${bulleHtml({ ...etat, ecran: "accueil" })}`,
    fin = `${bulleHtml({ ...etat, ecran: "fin" })}`;
  for (const { fort } of classeInventee.lignes) vrai(accueil.includes(fort), `absent de l'accueil : ${fort}`);
  egal(fin.match(/tutoTampon fait/g).length, gestes.length);
  vrai(`${bulleHtml({ ...etat, ecran: "geste" })}`.includes("Terminer la semaine"), "tout est fait");
  const seulement = new Set([gestes[0].id]);
  egal(`${cransHtml(gestes.slice(0, 4), seulement)}`.match(/class="fait"/g).length, 1);
  vrai(`${bulleHtml({ ...etat, faits: seulement, ecran: "geste" })}`.includes("Geste suivant"));
});

bloc("une autre classe : ses gestes reprennent ceux du CP, et l'accueil laisse choisir", () => {
  const autre = {
      classe: "essai",
      nom: "CM1-CM2",
      resume: "Un cours double",
      jours: [jours[0]],
      gestes: [
        { reprend: gestes[0].id, consigne: "Autrement" },
        { ...gestes[1], id: "nouveau" },
      ],
    },
    liste = { ...LISTE, autresClasses: [autre] },
    [duCp, parcours] = parcoursDeLaListe(liste, ["essai"]);
  egal(duCp.gestes.length, gestes.length);
  egal(parcours.gestes[0], { ...gestes[0], consigne: "Autrement" });
  egal(parcours.gestes[1].id, "nouveau");
  egal([parcours.jours.length, parcours.fin], [1, LISTE.fin], "ce qui n'est pas dit est celui du CP");
  egal(parcoursDeLaListe(liste, []).length, 1, "une classe absente de la page reste cachée");
  const accueil = `${bulleHtml({ tutoriel: duCp, parcours: [duCp, parcours], faits: new Set(), ecran: "accueil" })}`;
  for (const { classe, nom } of [duCp, parcours])
    vrai(accueil.includes(`data-classe="${classe}"`) && accueil.includes(nom), `${nom} ne se choisit pas`);
  vrai(!accueil.includes('aria-pressed="true"'), "à la première ouverture, rien n'est choisi");
  const rouvert = `${bulleHtml({ tutoriel: duCp, parcours: [duCp, parcours], choisie: "essai", faits: new Set(), ecran: "accueil" })}`;
  vrai(/data-classe="essai"\s+aria-pressed="true"/.test(rouvert), "la classe d'où l'on vient se voit");
  egal(rouvert.match(/aria-pressed="true"/g).length, 1);
});
