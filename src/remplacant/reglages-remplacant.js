/* Réglages › Pour le remplaçant : ce que l'enseignant prépare une fois pour toutes. Les trois repères de l'arrivée, son mot, la
   notice Word (à partir d'une trame, s'il n'en a pas) et la pochette à imprimer.
   Couche : fonctions (remplacant/). Emploie le socle, les prénoms cités (eleves/prenoms-cites.js), la notice rangée, la trame
     et la pochette ; employé par accompagnement/reglages.js, qui donne la zone.
   Données : écrit les sections « infosRemplacant » (le mot) et « reperesRemplacant » (les repères) des préférences.
   Accroches : aucune.
   Pourquoi ainsi : ces textes se lisent sans code. Un prénom y est signalé pendant la frappe, sans être refusé : « Rose » est
     aussi une couleur, et c'est l'enseignant qui sait. */
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { dateTexte } from "../coeur/temps.js";
import { prenomsCites } from "../eleves/prenoms-cites.js";
import { NoticeRangee } from "./notice-rangee.js";
import { PanneauRemplacant } from "./panneau-remplacant.js";
import { Pochette } from "./pochette.js";
import { telechargerLaTrame } from "./trame-notice.js";

/** Un repère à écrire : sa clé dans les préférences, son nom, un exemple.
 *  @typedef {{cle: "sante" | "appel" | "sortie", nom: string, exemple: string}} RepereAEcrire */
/** @type {ReadonlyArray<RepereAEcrire>} */
const REPERES_A_ECRIRE = Object.freeze([
  {
    cle: "sante",
    nom: "PAI et santé",
    exemple: "Ex. : deux PAI, voir la notice. Trousses dans l'armoire bleue du couloir.",
  },
  { cle: "appel", nom: "Appel et cantine", exemple: "Ex. : ici, puis à transmettre au bureau avant 9 h." },
  { cle: "sortie", nom: "Sortie", exemple: "Ex. : portail bleu. Personnes autorisées : classeur rouge." },
]);

/** Le champ d'un repère. @param {RepereAEcrire} repere */
const champDuRepere = ({ cle, nom, exemple }) =>
  html`<label class="reglageRepere"><span>${nom}</span>\
<input type="text" data-repere="${cle}" value="${Prefs.lire().reperesRemplacant?.[cle] || ""}" placeholder="${exemple}"></label>`;

/** La notice importée, son aperçu, ou de quoi en faire une. */
function noticeHtml() {
  const { notice } = Prefs.lire(),
    apercu = notice ? html`<button class="btn" id="reglagesNoticeApercu">Aperçu</button>` : "",
    importee = notice ? `Notice : ${notice.nom} (${dateTexte(new Date(notice.date))}).` : "Pas encore de notice.";
  return html`<div class="ligne">\
<button class="btn" id="reglagesNotice">${svg("fichier")} ${notice ? "Remplacer la notice (.docx)…" : "Importer la notice (.docx)…"}</button>${apercu}
      <button class="btn" id="reglagesTrame">${svg("word")} Créer une trame à remplir</button>
      <span class="small">${importee}</span><input type="file" id="reglagesNoticeEntree" accept=".docx" class="hidden"></div>`;
}

/** La section des Réglages : section(zone) la dessine et la branche. */
const ReglagesRemplacant = {
  /** @param {HTMLElement} zone */
  section(zone) {
    zone.innerHTML = html`<p class="small" style="margin-top:0">« Je suis remplaçant·e », sur l'écran de départ, ouvre la classe sans \
votre code. Les résultats, les motifs d'absence, les jours passés et vos notes restent fermés.</p>
      <h4>Trois repères, lus à l'arrivée</h4>${REPERES_A_ECRIRE.map(champDuRepere)}
      <h4>Votre mot</h4><textarea id="reglagesMotRemplacant" class="reglageMot" rows="4" \
placeholder="Ce qui aide à commencer la journée, en quelques lignes.">${Prefs.lire().infosRemplacant || ""}</textarea>
      <p class="small reglagePrenoms" id="reglagesPrenomsCites" role="status"></p>
      <h4>Notice de la classe</h4>${noticeHtml()}
      <h4>Pochette à imprimer</h4><div class="ligne">\
<button class="btn" id="reglagesPochette">${svg("imprimer")} Imprimer la pochette…</button>\
<span class="small">Pour un remplaçant qui n'ouvre pas l'ordinateur.</span></div>`;
    this.brancher(zone);
    this.prevenir(zone);
  },
  /** @param {HTMLElement} zone */
  brancher(zone) {
    zone.querySelectorAll(/** @type {"input"} */ ("[data-repere]")).forEach(champ => {
      champ.onchange = () =>
        Prefs.ecrire({
          reperesRemplacant: { ...Prefs.lire().reperesRemplacant, [String(champ.dataset.repere)]: champ.value.trim() },
        });
    });
    elementExige("#reglagesMotRemplacant", zone).onchange = evenement =>
      Prefs.ecrire({ infosRemplacant: /** @type {HTMLTextAreaElement} */ (evenement.target).value });
    zone.oninput = () => this.prevenir(zone);
    const entree = elementExige("#reglagesNoticeEntree", zone);
    elementExige("#reglagesNotice", zone).onclick = () => entree.click();
    entree.onchange = async () => {
      const fichier = /** @type {FileList} */ (entree.files)[0];
      if (!fichier) return;
      await NoticeRangee.importer(fichier);
      this.section(zone);
    };
    $("#reglagesNoticeApercu", zone)?.addEventListener("click", () => PanneauRemplacant.apercevoir("notice"));
    elementExige("#reglagesTrame", zone).onclick = () => telechargerLaTrame();
    elementExige("#reglagesPochette", zone).onclick = () => Pochette.ouvrir();
  },
  /** Prévient si un repère ou le mot cite un élève : tout le monde peut les lire. @param {HTMLElement} zone */
  prevenir(zone) {
    const champs = /** @type {NodeListOf<HTMLInputElement>} */ (zone.querySelectorAll("[data-repere], textarea")),
      cites = prenomsCites([...champs].map(champ => champ.value).join("\n")),
      message = elementExige("#reglagesPrenomsCites", zone);
    message.classList.toggle("alerte", cites.length > 0);
    message.textContent = cites.length
      ? `${cites.join(", ")} : ces textes se lisent sans code. Ce qui concerne un élève a sa place dans la notice, partie santé.`
      : "Ces textes se lisent sans code : écrivez-les sans prénom.";
  },
};

export { ReglagesRemplacant };
