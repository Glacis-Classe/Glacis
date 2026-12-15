// couvre: coeur/actions.js coeur/page.js coeur/temps.js calendrier/calendrier.js eleves/eleves-et-appel.js eleves/cantine.js eleves/appel.js
/* Cantine (eleves/cantine.js) : liste du jour (appel, sinon inscriptions, sinon liste habituelle du jour), nombre de
   repas sans les absents, et l'action de l'assistant qui valide la cantine d'un clic. Jeudi 5 novembre 2026, 10 h 20. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { Actions } from "../../src/coeur/actions.js";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { Cantine } from "../../src/eleves/cantine.js";

Store.mem.cal = structuredClone(CAL_DEFAUT);
const CLASSE = ["Alice", "Bruno", "Chloé", "David", "Emma"],
  J = Store.cleJour(),
  JEUDI = new Date(2026, 10, 5),
  VENDREDI = new Date(2026, 10, 6);
const raz = () => {
  Store.mem.eleves = { liste: [...CLASSE] };
  Store.mem.cantine = {};
  delete Store.mem[J];
  delete Store.mem["jour:2026-11-06"];
  Cantine.rendreChip = () => {};
};
const manquent = (...n) => {
  Store.mem[J] = { ...(Store.mem[J] || { date: "2026-11-05" }), absents: n };
};
bloc("rien de prévu : pas de liste, pas de nombre", () => {
  raz();
  egal(Cantine.liste(), null);
  egal(Cantine.source(), null);
  egal(Cantine.nombre(), null);
});
bloc("liste habituelle du jeudi, puis inscriptions du jour, puis appel : le plus précis l'emporte", () => {
  raz();
  Store.mem.cantine.habitudes = { jeudi: ["Alice", "Bruno", "Chloé"], vendredi: ["Emma"] };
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
  egal(Store.mem[J].cantine.liste, ["Alice", "Bruno"]);
  egal(Store.mem[J].cantine.valide, true);
  egal(Store.mem[J].absents, ["Emma"], "l'appel de la classe est gardé");
});
bloc("nombre de repas : les absents sont retirés", () => {
  raz();
  Store.mem.cantine.habitudes = { jeudi: ["Alice", "Bruno", "Chloé", "Zoé"] };
  manquent("Bruno");
  egal(Cantine.nombre(), 2);
});
bloc("une journée sans appel de cantine ne compte pas comme un appel", () => {
  raz();
  manquent();
  egal(Cantine.etat(), null);
  egal(Cantine.etat(VENDREDI), null);
});

const action = () => Actions.liste.find(a => a.id === "cantine");
const situation = (x = {}) => ({
  date: "2026-11-05",
  moment: "classe",
  etat: { demi: "matin", appel: { matin: { valide: true } } },
  dossier: true,
  ...x,
});
bloc("assistant : propose de valider la cantine une fois l'appel du matin validé", () => {
  raz();
  Store.mem.cantine.habitudes = { jeudi: ["Alice", "Bruno", "Chloé"] };
  manquent("Chloé");
  const p = action().quand(situation());
  vrai(p, "proposée");
  egal(p.bouton, "Valider 2 repas");
  egal(p.cle, "cantine:2026-11-05");
  vrai(/liste habituelle/.test(p.raison), p.raison);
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
  Store.mem.cantine.habitudes = { jeudi: ["Alice", "Bruno", "Chloé"] };
  manquent("Bruno");
  const r = await action().faire({ date: "2026-11-05" });
  egal(r.texte, "Cantine validée : 2 repas");
  egal(Cantine.etat(), { ...Cantine.etat(), liste: ["Alice", "Bruno", "Chloé"], valide: true });
  egal(action().quand(situation()), null, "déjà validée : plus de proposition");
  egal(await action().faire({ date: "2026-11-05" }), null, "pas deux fois");
  await action().annuler(r.donnees);
  egal(Cantine.etat().valide, false);
  egal(Cantine.liste(), ["Alice", "Bruno", "Chloé"]);
});
