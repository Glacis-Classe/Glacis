/* Action de l'assistant « Cahier journal de la semaine suivante » (registre coeur/actions.js).
   Seulement pour qui travaille déjà avec un cahier journal Word (au moins un fichier importé ou créé) : la semaine finie,
   l'assistant propose de créer celui de la semaine de classe suivante, rempli de ce qui est préparé. Annuler le retire
   tant qu'il n'a pas été modifié.
   Couche : fonctions (journee/). Emploie le fichier Word de la semaine (cahier-journal-word.js : CahierJournalWord), la
     dernière semaine finie (rapport.js : SemaineFinie) et le socle.
   Données : lit les imports du cahier journal (Store « cj ») ; écrit et retire le fichier par CahierJournalWord.
   Accroches : déclare l'action « cahier-journal » (Actions.declarer, rang 100) ; son geste « Voir la semaine » ouvre
     Préparer par le socle (ouvrirVue).
   Pourquoi ainsi : l'action s'inscrit d'elle-même auprès du registre ; personne n'importe ce module (venue de
     cahier-journal-word.js, décembre 2026). */
import { dateDuTexte, lundiDe } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, texteDeLaDate } from "../coeur/temps.js";
import { ouvrirVue } from "../coeur/vues.js";
import { CahierJournalWord } from "./cahier-journal-word.js";
import { SemaineFinie } from "./rapport.js";

/** Les semaines déjà regardées (« cahier-journal:AAAA-MM-JJ ») dont le fichier existe : l'assistant ne les propose plus. */
const semainesVues = new Set();

Actions.declarer({
  id: "cahier-journal",
  rang: 100,
  nom: "Cahier journal de la semaine suivante",
  icone: "cahierJ",
  priorite: 30,
  description:
    "Pour un cahier journal tenu dans Word : la semaine finie, crée le fichier de la semaine de classe suivante dans le dossier « cahier-journal », rempli de ce qui est préparé.",
  /** Dit quand l'export se déclenche : une semaine finie, la suivante dans moins de trois semaines, son fichier pas encore créé.
   *  @param {import("../coeur/actions.js").Sujet} semaine ce que l'assistant sait de la semaine
   *  @param {import("./rapport.js").ContexteDeFinDeSemaine} contexte */
  async quand(semaine, contexte) {
    if (!semaine.dossier || semaine.remp || !Object.keys(Store.get("cj").imports || {}).length) return null;
    const finie = SemaineFinie.derniere(semaine, contexte);
    if (!finie?.suivant || (finie.suivant.getTime() - finie.jour.getTime()) / 864e5 > 21) return null;
    const lundi = lundiDe(finie.suivant),
      cle = "cahier-journal:" + texteDeLaDate(lundi),
      dejaFaite = Actions.entree(cle);
    if (dejaFaite && !dejaFaite.annule) return null;
    if (semainesVues.has(cle) || (await CahierJournalWord.existe(lundi))) {
      semainesVues.add(cle);
      return null;
    }
    return {
      cle,
      date: texteDeLaDate(lundi),
      titre: `Créer le cahier journal de la semaine du ${dateTexte(lundi)}`,
      bouton: "Créer le fichier Word",
      raison:
        `« ${CahierJournalWord.nom(lundi)} » sera rangé dans le dossier « cahier-journal », ` +
        `avec ce qui est déjà préparé pour cette semaine. Ouvrez-le dans Word ; dès qu’il est enregistré, Glacis le relit.`,
      gestes: [{ nom: "Voir la semaine", faire: () => ouvrirVue("prep", "semaine", lundi) }], // Préparer › La semaine
    };
  },
  /** Fait l'export. @param {{date: string, cle: string}} options la semaine proposée */
  async faire(options) {
    const lundi = dateDuTexte(options.date);
    semainesVues.delete(options.cle);
    if (await CahierJournalWord.existe(lundi)) return null;
    const resultat = await CahierJournalWord.ecrire(lundi);
    return {
      texte: `Cahier journal de la semaine du ${dateTexte(lundi)} créé (dossier « cahier-journal »)`,
      donnees: resultat,
    };
  },
  /** Retire le fichier créé, s'il n'a pas été modifié depuis. @param {{nom: string, modif: number}} fichierCree */
  async annuler(fichierCree) {
    return await CahierJournalWord.retirer(fichierCree.nom, fichierCree.modif);
  },
});
