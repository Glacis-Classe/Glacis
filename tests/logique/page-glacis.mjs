/* Environnement des tests de logique pour les modules qui, en se chargeant, branchent un geste sur un élément précis de
   la page sans vérifier qu'il existe, ou qui y écrivent un message : la page vide de tests/logique/page-vide.mjs, plus un élément inerte pour chacun
   de ces identifiants, et pour eux seuls :
   - « vueRituels » : la vue des rituels (rituels/pdf.js et les rituels y branchent leurs clics) ;
   - « date » : la date de l'en-tête (rituels/organisation.js en fait un bouton) ;
   - « toasts » : la zone des messages (coeur/messages.js y pose les avertissements, toast(…, "warn")).
   Chacun doit exister dans le squelette de la page (src/index.html), sinon le test s'arrête : rien n'est inventé.
   Tout autre identifiant reste introuvable (null), comme dans une page vide. Ces modules sont notés dans
   docs/DETTES_ET_PISTES.md (effet au chargement). */
import fs from "node:fs";
import { fabriquerElement } from "./page-vide.mjs";

const IDENTIFIANTS = ["vueRituels", "date", "toasts"];
const SQUELETTE = fs.readFileSync(new URL("../../src/index.html", import.meta.url), "utf8");
const elements = new Map();
for (const id of IDENTIFIANTS) {
  if (!SQUELETTE.includes(` id="${id}"`)) throw new Error(`page-glacis.mjs : « ${id} » n'est plus dans src/index.html`);
  elements.set(id, Object.assign(fabriquerElement("div"), { id }));
}
const IDENTIFIANT_SEUL = /^#([\w-]+)$/;

document.getElementById = id => elements.get(id) ?? null;
/* seul un sélecteur « #identifiant » trouve un élément ; tout autre sélecteur ne trouve rien, comme dans une page vide */
document.querySelector = selecteur => elements.get(IDENTIFIANT_SEUL.exec(selecteur)?.[1]) ?? null;
