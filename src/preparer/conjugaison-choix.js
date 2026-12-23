/* PRÉPARER › CONJUGAISON, les choix : verbes, temps et personnes pris dans le modèle, et les cases du formulaire.
   Couche : fonctions (preparer/). Sorti de conjugaison.js sans rien changer.
   Données : ne lit ni n'écrit rien : rend des listes et des morceaux de page.
   Accroches : aucune. */
import { html } from "../coeur/page.js";

/** les personnes d'un temps : à l'impératif, seulement tu, nous, vous (tu si aucune n'est choisie) */
function personnesPourLeTemps(/** @type {string} */ temps, /** @type {number[]} */ personnesChoisies) {
  if (temps !== "imperatif") return personnesChoisies;
  return personnesChoisies
    .filter((/** @type {number} */ personne) => [1, 3, 4].includes(personne))
    .concat(personnesChoisies.some((/** @type {number} */ personne) => [1, 3, 4].includes(personne)) ? [] : [1]);
}
/** le pronom d'une ligne d'un tableau de conjugaison (« j' » devant une voyelle ; rien à l'impératif) */
function pronomDuTableau(
  /** @type {string} */ temps,
  /** @type {number} */ personne,
  /** @type {import("./conjugaison.js").FormeConjuguee | null | undefined} */ forme
) {
  if (temps === "imperatif") return "";
  if (personne === 0 && forme && /^[aeéèêiîoôuûh]/i.test(forme.mot)) return "j'";
  return ["je", "tu", "il / elle", "nous", "vous", "ils / elles"][personne];
}
/** les verbes d'un temps : pouvoir et devoir n'ont pas d'impératif */
function verbesPourLeTemps(/** @type {string} */ temps, /** @type {string[]} */ verbesChoisis) {
  return temps === "imperatif"
    ? verbesChoisis.filter((/** @type {string} */ verbe) => !["pouvoir", "devoir"].includes(verbe))
    : verbesChoisis;
}
/** les verbes, temps et personnes choisis, ou ceux de départ quand une liste est vide */
function choixDuModele(/** @type {import("./conjugaison.js").ModeleDeConjugaison} */ modele) {
  return {
    verbesChoisis: modele.verbes.length ? modele.verbes : ["être"],
    tempsChoisis: modele.temps.length ? modele.temps : ["present"],
    personnesChoisies: modele.personnes.length ? modele.personnes : [0, 1, 2, 3, 4, 5],
  };
}
/** un groupe de verbes du formulaire : sa case (tout le groupe), puis une pastille par verbe */
function groupeDeVerbesHtml(
  /** @type {string} */ groupe,
  /** @type {string[]} */ verbes,
  /** @type {Set<string>} */ verbesChoisis
) {
  const pastilles = verbes.map(
    (/** @type {string} */ verbe) =>
      html`<label class="pastilleChoix${verbesChoisis.has(verbe) ? " on" : ""}"><input type="checkbox" data-verbe="${verbe}"${verbesChoisis.has(verbe) ? html` checked` : ""}>${verbe}</label>`
  );
  const toutCoche = verbes.every((/** @type {string} */ verbe) => verbesChoisis.has(verbe));
  return html`<div class="conjugaisonGroupe"><label class="caseACocher conjugaisonGroupeTitre"><input type="checkbox" data-groupe="${groupe}"${toutCoche ? html` checked` : ""}> <b>${groupe}</b>\
</label>
        <div class="conjugaisonGroupeVerbes">${pastilles}</div></div>`;
}
/** les pastilles des personnes du formulaire (je, tu, il / elle…) */
function personnesHtml(/** @type {import("./conjugaison.js").ModeleDeConjugaison} */ modele) {
  return ["je", "tu", "il / elle", "nous", "vous", "ils / elles"].map(
    (pronom, personne) =>
      html`<label class="pastilleChoix${modele.personnes.includes(personne) ? " on" : ""}"><input type="checkbox" \
data-personne="${personne}"${modele.personnes.includes(personne) ? html` checked` : ""}>${pronom}</label>`
  );
}

export { personnesPourLeTemps, pronomDuTableau, verbesPourLeTemps, choixDuModele, groupeDeVerbesHtml, personnesHtml };
