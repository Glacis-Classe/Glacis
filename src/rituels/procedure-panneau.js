/* « Comment je fais ? » : la procédure du calcul mental affichée en grand au TBI, par-dessus les cartes du rituel :
   ce que je regarde dans les nombres, la phrase à dire, un dessin (boîtes de 10, barres de dizaines), l'exemple en
   étapes révélées une à une, l'erreur fréquente ; au palier Approfondir, une autre façon. En « Réviser » (ou pour
   l'objectif « Choisir et comparer »), le bouton ouvre le répertoire des procédures déjà vues.
   Couche : fonctions (rituels/).
   Données : lit et écrit le réglage « procedure » de la progression du niveau (RitProgression : « pratique », « demande »
     ou « cachee » ; absent : « pratique »).
   Accroches : aucune.
   Pourquoi ainsi : suit l'enseignement explicite vu en formation (novembre 2026) : en « Apprendre », le panneau s'ouvre
     seul et l'enseignant déroule les étapes (je fais) ; en « S'entraîner », il reste derrière le bouton (nous faisons) ;
     en « Réviser », la classe choisit dans le répertoire. Décision du 14 décembre 2026 (maquette V2). */

import { $, elementExige, html } from "../coeur/page.js";
import { Rituels } from "./onglet-rituels.js";
import { procedureDe } from "./procedures-calcul.js";
import { RIT_ANNEE, RIT_CALCULS } from "./progression-banque.js";
import { RitProgression } from "./progression.js";
import { ritNiveau, ritPalier } from "./rituels-multi-niveaux.js";

/** @typedef {import("./procedures-calcul.js").Procedure} Procedure */
/** @typedef {import("./procedures-calcul.js").DessinDeProcedure} DessinDeProcedure */

/** Les trois choix du réglage « Procédure », dans l'ordre de la liste. */
const REGLAGES_PROCEDURE = [
  ["pratique", "Selon la pratique"],
  ["demande", "Sur demande"],
  ["cachee", "Cachée"],
];

/** La phrase à dire : les mots entre astérisques sont mis en valeur. @param {string} texte */
const phraseHtml = texte => texte.split("*").map((morceau, rang) => (rang % 2 ? html`<b>${morceau}</b>` : morceau));

/** Une boîte de 10 : les jetons du départ, puis ceux qu'on ajoute (en bleu) ; les derniers du départ barrés quand on les retire.
 *  @param {number} debut le rang du premier jeton de la boîte @param {{rouges: number, bleus?: number, retires?: number}} jetons */
const boiteHtml = (debut, { rouges, bleus = 0, retires = 0 }) => {
  const cases = Array.from({ length: 10 }, (_, rang) => {
    const n = debut + rang;
    if (n < rouges) return n >= rouges - retires ? "jeton depart retire" : "jeton depart";
    return n < rouges + bleus ? "jeton ajoute" : "jeton";
  });
  return html`<div class="procedureBoite">${cases.map(classe => html`<i class="${classe}"></i>`)}</div>`;
};

/** Les barres de dizaines et les cubes des unités : en bleu ce qu'on ajoute, barré ce qu'on retire.
 *  @param {NonNullable<DessinDeProcedure["dizaines"]>} nombres */
const dizainesHtml = ({ dizaines, unites, ajoutees = 0, retirees = 0, unitesAjoutees = 0, unitesRetirees = 0 }) => {
  const barres = Array.from({ length: dizaines + ajoutees }, (_, rang) => {
    if (rang >= dizaines) return "barreDizaine ajoute";
    return rang >= dizaines - retirees ? "barreDizaine retire" : "barreDizaine";
  });
  const cubes = Array.from({ length: unites + unitesAjoutees }, (_, rang) => {
    if (rang >= unites) return "uniteCube ajoute";
    return rang >= unites - unitesRetirees ? "uniteCube retire" : "uniteCube";
  });
  return html`<div class="procedureDizaines">
    ${barres.map(classe => html`<i class="${classe}"></i>`)}
    <span class="procedureCubes">${cubes.map(classe => html`<i class="${classe}"></i>`)}</span>
  </div>`;
};

/** Le dessin d'une procédure, ou rien. @param {DessinDeProcedure|undefined} dessin */
const dessinHtml = dessin => {
  if (dessin?.boites) {
    const total = (dessin.boites.rouges || 0) + (dessin.boites.bleus || 0),
      debuts = Array.from({ length: Math.max(1, Math.ceil(total / 10)) }, (_, rang) => rang * 10);
    return html`<div class="procedureDessin">${debuts.map(debut => boiteHtml(debut, /** @type {NonNullable<DessinDeProcedure["boites"]>} */ (dessin.boites)))}</div>`;
  }
  return dessin?.dizaines ? html`<div class="procedureDessin">${dizainesHtml(dessin.dizaines)}</div>` : "";
};

/** Les étapes de l'exemple : celles qui ne sont pas encore montrées restent masquées ; la dernière est le résultat.
 *  @param {string[][]} etapes les [calcul, mot] @param {number} visibles */
const etapesHtml = (etapes, visibles) =>
  html`<ol class="procedureEtapes">
    ${etapes.map(
      ([calcul, mot], rang) =>
        html`<li class="procedureEtape${rang >= visibles ? " masquee" : ""}${rang === etapes.length - 1 ? " resultat" : ""}">
          <span class="procedureCalcul">${calcul}</span><span class="procedureMot">${mot}</span>
        </li>`
    )}
  </ol>`;

/** Au palier Approfondir : une autre façon de faire le même calcul, à comparer. @param {{nom: string, etapes: string[]}|undefined} autre */
const autreHtml = autre =>
  autre && ritPalier() === "expert"
    ? html`<div class="procedureAutre"><b>Une autre façon : ${autre.nom}</b> ${autre.etapes.join(" → ")}</div>`
    : "";

/** Un texte posé après « : », en français sans majuscule (« Attention : je ne recompte pas… »). @param {string} texte */
const apresDeuxPoints = texte => texte.charAt(0).toLowerCase() + texte.slice(1);

/** Le nom affiché d'une procédure : celui de l'objectif du rituel. @param {string} id @param {Procedure} procedure */
const nomDe = (id, procedure) => RIT_CALCULS[id]?.nom || procedure.nom || id;

/** Le panneau « Comment je fais ? » du rituel de calcul mental : bouton, panneau, répertoire et réglage. */
const ProcedurePanneau = {
  /** Les objectifs dont le panneau s'est déjà ouvert seul pendant cette séance (niveau|objectif). @type {Set<string>} */
  ouvertsSeuls: new Set(),
  /** Le réglage du niveau : « pratique » (selon la pratique, par défaut), « demande » ou « cachee ». */
  reglage() {
    const valeur = RitProgression.config().procedure;
    return REGLAGES_PROCEDURE.some(([cle]) => cle === valeur) ? valeur : "pratique";
  },
  /** Vrai quand le bouton ouvre le répertoire plutôt qu'une procédure. @param {string} id */
  estRepertoire(id) {
    return RitProgression.config().mode === "revoir" || id === "strategie";
  },
  /** Ajoute la liste « Procédure » aux réglages du rituel (#ritOpts). */
  options() {
    const zone = $("#optionsDuRituel");
    if (!zone) return;
    const actuel = this.reglage();
    zone.insertAdjacentHTML(
      "beforeend",
      html`<label title="Quand afficher « Comment je fais ? » : la procédure expliquée en grand"
        >Procédure
        <select id="procedureReglage">
          ${REGLAGES_PROCEDURE.map(
            ([cle, libelle]) => html`<option value="${cle}" ${cle === actuel ? html`selected` : ""}>${libelle}</option>`
          )}
        </select></label
      >`
    );
    elementExige("#procedureReglage", zone).addEventListener("change", evenement => {
      RitProgression.modifier(
        reglages => (reglages.procedure = /** @type {HTMLSelectElement} */ (evenement.target).value)
      );
      Rituels.rendre();
    });
  },
  /** Le bouton à poser à côté de l'objectif, ou rien (réglage « Cachée », objectif sans procédure).
   *  @param {string} id l'objectif de calcul affiché
   *  @returns {string} le morceau html`…` du bouton */
  bouton(id) {
    if (this.reglage() === "cachee") return "";
    if (this.estRepertoire(id))
      return html`<div class="procedureAppel"><button type="button" class="btn grand actionPrincipale" id="procedureBouton">Mes procédures</button></div>`;
    return procedureDe(id, ritNiveau())
      ? html`<div class="procedureAppel"><button type="button" class="btn grand actionPrincipale" id="procedureBouton">Comment je fais ?</button></div>`
      : "";
  },
  /** Branche le bouton posé par bouton() et, en « Apprendre » selon la pratique, ouvre le panneau une fois par objectif.
   *  @param {string} id l'objectif de calcul affiché */
  brancher(id) {
    const bouton = $("#procedureBouton");
    if (!bouton) return;
    bouton.addEventListener("click", () => (this.estRepertoire(id) ? this.ouvrirRepertoire() : this.ouvrir(id)));
    const cle = ritNiveau() + "|" + id;
    if (this.reglage() !== "pratique" || RitProgression.config().mode !== "apprendre" || this.ouvertsSeuls.has(cle))
      return;
    this.ouvertsSeuls.add(cle);
    this.ouvrir(id);
  },
  /** Pose le voile et son panneau par-dessus les cartes ; Échap ou « Fermer » le retirent. @param {string} contenu @returns {?HTMLElement} */
  poser(contenu) {
    this.fermer();
    const zone = $("#zoneDuRituel");
    if (!zone) return null;
    zone.insertAdjacentHTML(
      "beforeend",
      html`<div class="procedureVoile" id="procedureVoile">
        <div class="procedurePanneau" role="dialog" aria-label="Comment je fais ?" tabindex="-1">${contenu}</div>
      </div>`
    );
    const voile = /** @type {HTMLElement} */ ($("#procedureVoile", zone));
    voile.addEventListener("keydown", evenement => evenement.key === "Escape" && this.fermer());
    voile.addEventListener("click", evenement => evenement.target === voile && this.fermer());
    elementExige(".procedurePanneau", voile).focus();
    return voile;
  },
  /** Retire le panneau s'il est ouvert. */
  fermer() {
    $("#procedureVoile")?.remove();
  },
  /** Le contenu du panneau d'une procédure, avec les étapes montrées jusqu'à « visibles ». @param {string} id @param {Procedure} procedure @param {number} visibles */
  contenu(id, procedure, visibles) {
    const toutes = visibles >= procedure.etapes.length;
    return html`<div class="procedureTitre">Comment je fais ?</div>
      <div class="procedureNom">${nomDe(id, procedure)}</div>
      <div class="procedureRegarde">Je regarde les nombres : <b>${apresDeuxPoints(procedure.regarde)}</b></div>
      <div class="procedureDire">${phraseHtml(procedure.dire)}</div>
      <div class="procedureBas">${dessinHtml(procedure.dessin)}${etapesHtml(procedure.etapes, visibles)}</div>
      ${procedure.attention && html`<div class="procedureAttention"><b>Attention :</b> ${apresDeuxPoints(procedure.attention)}</div>`}
      ${procedure.note && html`<div class="procedureNote">${procedure.note}</div>`} ${autreHtml(procedure.autre)}
      <div class="procedurePied">
        ${!toutes && html`<button type="button" class="btn" data-procedure="tout">Tout montrer</button>`}
        ${!toutes && html`<button type="button" class="btn actionPrincipale" data-procedure="suivante">Étape suivante ›</button>`}
        <button type="button" class="btn" data-procedure="fermer">Fermer</button>
      </div>`;
  },
  /** Ouvre le panneau d'une procédure, la première étape seule montrée.
   *  @param {string} id l'objectif (clé de RIT_CALCULS) @param {number} [visibles] le nombre d'étapes montrées */
  ouvrir(id, visibles = 1) {
    const procedure = procedureDe(id, ritNiveau());
    if (!procedure) return;
    const voile = this.poser(this.contenu(id, procedure, visibles));
    if (!voile) return;
    /** @type {NodeListOf<HTMLElement>} */ (voile.querySelectorAll("[data-procedure]")).forEach(bouton =>
      bouton.addEventListener("click", () => {
        const geste = bouton.dataset.procedure;
        if (geste === "fermer") this.fermer();
        else this.ouvrir(id, geste === "tout" ? procedure.etapes.length : visibles + 1);
      })
    );
  },
  /** Les objectifs du répertoire : ceux déjà enseignés, sinon ceux proposés jusqu'à la période ; ceux qui ont une procédure. */
  idsDuRepertoire() {
    const progression = RitProgression,
      contexte = progression.contexte(),
      enseignes = progression.enseignements("calcul"),
      proposes = (RIT_ANNEE[contexte.niveau] || RIT_ANNEE.CP).calcul.slice(0, contexte.periode).flat(),
      ids = enseignes.length ? enseignes : proposes;
    return [...new Set(ids)].filter(id => procedureDe(id, contexte.niveau));
  },
  /** Ouvre le répertoire des procédures déjà vues ; un clic sur l'une l'ouvre en grand. */
  ouvrirRepertoire() {
    const niveau = ritNiveau(),
      ids = this.idsDuRepertoire(),
      // une ligne du répertoire : le nom, la phrase à dire et l'exemple en raccourci
      ligne = (/** @type {string} */ id) => {
        const procedure = /** @type {Procedure} */ (procedureDe(id, niveau));
        return html`<li>
          <button type="button" class="procedureLigne" data-objectif="${id}">
            <b>${nomDe(id, procedure)}</b><span>${phraseHtml(procedure.dire)}</span>
            <small>${procedure.etapes.map(([calcul]) => calcul).join(" → ")}</small>
          </button>
        </li>`;
      };
    const voile = this.poser(
      html`<div class="procedureTitre">Mes procédures</div>
        <div class="procedureNom">Laquelle convient à ces nombres ?</div>
        <ul class="procedureRepertoire">
          ${ids.map(ligne)}
        </ul>
        <div class="procedurePied"><button type="button" class="btn" data-procedure="fermer">Fermer</button></div>`
    );
    if (!voile) return;
    /** @type {NodeListOf<HTMLElement>} */ (voile.querySelectorAll("[data-objectif]")).forEach(bouton =>
      bouton.addEventListener("click", () => this.ouvrir(/** @type {string} */ (bouton.dataset.objectif)))
    );
    elementExige('[data-procedure="fermer"]', voile).addEventListener("click", () => this.fermer());
  },
};

export { ProcedurePanneau };
