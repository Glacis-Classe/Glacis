// couvre: eleves/panneau-eleves.js
/* Les groupes du jour, au hasard : l'enseignant change la taille, refait les groupes, clique des prénoms et des titres ; un élève
   part ou revient, un autre arrive dans la classe, un autre poste refait les groupes. Après chaque geste, chaque élève présent est
   dans un groupe (ou « à placer ») et un seul. Prénoms fictifs. */
import "./page-glacis.mjs";
import { auHasard } from "./au-hasard.mjs";
import { bloc } from "./verifications.mjs";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { Store } from "../../src/coeur/stockage.js";
import { absents, ecrireJour, eleves } from "../../src/eleves/eleves-et-appel.js";
import { Groupes, groupesSansConflit } from "../../src/eleves/panneau-eleves.js";

const CLASSE = ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid", "Gaëlle", "Hugo", "Inès"];
Groupes.rendre = () => {}; // pas d'écran ici

/** Une classe neuve, ses groupes déjà faits. */
function classeNeuve() {
  Store.memoire.cal = structuredClone(CAL_DEFAUT);
  Store.memoire.eleves = { liste: [...CLASSE] };
  Store.memoire[Store.cleJour()] = { date: "2026-11-05", absents: [] };
  Store.memoire.prefs = {};
  Groupes.eleveChoisi = null;
  Groupes.faire();
}
/** Les prénoms montrés à l'écran, groupe après groupe, puis « à placer ». */
const places = () => [...Groupes.etat().groupes, Groupes.etat().aPlacer].flat();

/** Les gestes possibles, chacun rend ce qu'il a touché (pour raconter l'histoire si l'essai échoue). */
const GESTES = {
  taille: ({ entier }) => Groupes.regler(reglages => (reglages.taille = entier(2, 6))),
  refaire: () => Groupes.faire(),
  /** Un clic sur un prénom : le choisir, ou l'échanger avec celui déjà choisi. */
  prenom({ choisir }) {
    const prenom = choisir(places());
    Groupes.clic(prenom);
    return prenom;
  },
  /** Un clic sur le titre d'un groupe : y déplacer l'élève choisi. */
  titre({ entier }) {
    const rang = entier(0, Groupes.etat().groupes.length - 1);
    Groupes.deplacer(rang);
    return rang;
  },
  /** Un élève noté absent, ou revenu. */
  appel({ choisir }) {
    const eleve = choisir(eleves()),
      liste = absents();
    ecrireJour({ absents: liste.includes(eleve) ? liste.filter(absent => absent !== eleve) : [...liste, eleve] });
    return eleve;
  },
  /** Un élève à placer à la main, réglage de la fenêtre. */
  placerALaMain({ choisir }) {
    const eleve = choisir(eleves());
    Groupes.regler(reglages => (reglages.exclus = [eleve]));
    return eleve;
  },
  /** Un élève nouveau dans la classe. */
  arrivee({ entier }) {
    const nouveau = `Arrivé ${entier(1, 3)}`;
    if (!eleves().includes(nouveau)) Store.memoire.eleves = { liste: [...eleves(), nouveau] };
    return nouveau;
  },
  /** L'autre poste a refait les groupes. */
  autrePoste({ entier }) {
    Groupes.ecrire({ groupes: groupesSansConflit(eleves(), entier(2, 6), []).groupes, aPlacer: [] });
  },
};
/** Échoue si un élève présent n'est dans aucun groupe, ou si un prénom est écrit deux fois. @param {string[]} histoire */
function verifier(histoire) {
  const montres = places(),
    presents = eleves().filter(eleve => !absents().includes(eleve)),
    perdus = presents.filter(eleve => !montres.includes(eleve)),
    doubles = montres.filter((eleve, rang) => montres.indexOf(eleve) !== rang);
  if (perdus.length || doubles.length)
    throw new Error(`perdus : ${perdus} ; en double : ${doubles}\n    ${histoire.join("\n    ")}`);
}

bloc("au hasard : chaque élève présent est dans un groupe et un seul, après n'importe quelle suite de gestes", () => {
  auHasard(300, sort => {
    classeNeuve();
    const histoire = [];
    for (let numero = 0; numero < 40; numero++) {
      const geste = sort.choisir(Object.keys(GESTES));
      histoire.push(`${geste} ${GESTES[geste](sort) ?? ""}`);
      verifier(histoire);
    }
  });
});
