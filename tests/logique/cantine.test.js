// couvre: coeur/actions.js coeur/page.js coeur/temps.js calendrier/calendrier.js eleves/eleves-et-appel.js eleves/cantine.js eleves/appel.js
/* Cantine (eleves/cantine.js) : liste du jour (appel, sinon inscriptions, sinon liste habituelle du jour), nombre de
   repas sans les absents, et l'action de l'assistant qui valide la cantine d'un clic. Jeudi 5 novembre 2026, 10 h 20. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { Actions } from "../../src/coeur/actions.js";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { Cantine } from "../../src/eleves/cantine.js";

Store.memoire.cal = structuredClone(CAL_DEFAUT);
const CLASSE = ["Alice", "Bruno", "Chloé", "David", "Emma"],
  CLE_DU_JOUR = Store.cleJour(),
  JEUDI = new Date(2026, 10, 5),
  VENDREDI = new Date(2026, 10, 6);
/** Repart d'une classe de cinq élèves, sans cantine ni absent. */
const raz = () => {
  Store.memoire.eleves = { liste: [...CLASSE] };
  Store.memoire.cantine = {};
  delete Store.memoire[CLE_DU_JOUR];
  delete Store.memoire["jour:2026-11-06"];
  Cantine.rendreChip = () => {};
};
const manquent = (...n) => {
  Store.memoire[CLE_DU_JOUR] = { ...(Store.memoire[CLE_DU_JOUR] || { date: "2026-11-05" }), absents: n };
};
bloc("rien de prévu : pas de liste, pas de nombre", () => {
  raz();
  egal(Cantine.liste(), null);
  egal(Cantine.source(), null);
  egal(Cantine.nombre(), null);
});
bloc("liste habituelle du jeudi, puis inscriptions du jour, puis appel : le plus précis l'emporte", () => {
  raz();
  Store.memoire.cantine.habitudes = { jeudi: ["Alice", "Bruno", "Chloé"], vendredi: ["Emma"] };
  egal([Cantine.liste(), Cantine.source()], [["Alice", "Bruno", "Chloé"], "habitude"]);
  egal(Cantine.liste(VENDREDI), ["Emma"]);
  Cantine.inscrire(JEUDI, ["Bruno", "David", "David"]);
  egal([Cantine.liste(), Cantine.source()], [["Bruno", "David"], "inscription"]);
  Cantine.ecrire(["Alice"], false);
  egal([Cantine.liste(), Cantine.source()], [["Alice"], "appel"]);
  Cantine.inscrire(JEUDI, null);
  egal(Cantine.inscriptions()["2026-11-05"], undefined, "inscription retirée");
});
bloc("appel de la cantine : sans doublon ni prénom inconnu, enregistré dans la journée", () => {
  raz();
  manquent("Emma");
  Cantine.ecrire(["Alice", "Alice", "Zoé", "Bruno"], true);
  egal(Store.memoire[CLE_DU_JOUR].cantine.liste, ["Alice", "Bruno"]);
  egal(Store.memoire[CLE_DU_JOUR].cantine.valide, true);
  egal(Store.memoire[CLE_DU_JOUR].absents, ["Emma"], "l'appel de la classe est gardé");
});
bloc("nombre de repas : les absents sont retirés", () => {
  raz();
  Store.memoire.cantine.habitudes = { jeudi: ["Alice", "Bruno", "Chloé", "Zoé"] };
  manquent("Bruno");
  egal(Cantine.nombre(), 2);
});
bloc("une journée sans appel de cantine ne compte pas comme un appel", () => {
  raz();
  manquent();
  egal(Cantine.etat(), null);
  egal(Cantine.etat(VENDREDI), null);
});

const action = () => Actions.liste.find(une => une.id === "cantine");
/** Ce que l'assistant regarde : un matin de classe, l'appel validé, sauf ce que `x` change. */
const situation = (x = {}) => ({
  date: "2026-11-05",
  moment: "classe",
  etat: { demi: "matin", appel: { matin: { valide: true } } },
  dossier: true,
  ...x,
});
bloc("assistant : propose de valider la cantine une fois l'appel du matin validé", () => {
  raz();
  Store.memoire.cantine.habitudes = { jeudi: ["Alice", "Bruno", "Chloé"] };
  manquent("Chloé");
  const proposition = action().quand(situation());
  vrai(proposition, "proposée");
  egal(proposition.bouton, "Valider 2 repas");
  egal(proposition.cle, "cantine:2026-11-05");
  vrai(/liste habituelle/.test(proposition.raison), proposition.raison);
  egal(
    action().quand(situation({ etat: { demi: "matin", appel: { matin: { valide: false } } } })),
    null,
    "appel du matin pas validé"
  );
  egal(action().quand(situation({ etat: { demi: "apm", appel: { matin: { valide: true } } } })), null, "l'après-midi");
  egal(action().quand(situation({ moment: "avant" })), null, "avant la classe");
});
bloc("assistant : valider d'un clic, puis annuler (la liste reste, à vérifier)", async () => {
  raz();
  Store.memoire.cantine.habitudes = { jeudi: ["Alice", "Bruno", "Chloé"] };
  manquent("Bruno");
  const retour = await action().faire({ date: "2026-11-05" });
  egal(retour.texte, "Cantine validée : 2 repas");
  egal(Cantine.etat(), { ...Cantine.etat(), liste: ["Alice", "Bruno", "Chloé"], valide: true });
  egal(action().quand(situation()), null, "déjà validée : plus de proposition");
  egal(await action().faire({ date: "2026-11-05" }), null, "pas deux fois");
  await action().annuler(retour.donnees);
  egal(Cantine.etat().valide, false);
  egal(Cantine.liste(), ["Alice", "Bruno", "Chloé"]);
});
