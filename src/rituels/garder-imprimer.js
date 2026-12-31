/* RITUELS : garder la série en cours, la verrouiller, l'imprimer
   · la série tirée reste la même quand on change d'onglet (tant que le niveau et le palier ne changent pas)
   · Garder (le cadenas) : elle ne change plus du tout, même après fermeture (prefs.rituels.verrous)
   · Imprimer : fiche élève (prénom, date, cases à remplir), une ou deux par page, corrigé en option
   Couche : fonctions (rituels/).
   Données : lit et écrit prefs.rituels.verrous (les séries gardées, par ritPrefs et ritRegler) ; les séries tirées ne vivent qu'en mémoire (RitMemo.memoire).
   Accroches : aucune.
   Pourquoi ainsi : Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, esc, html } from "../coeur/page.js";
import { feuilleDeCharte } from "../coeur/palette.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { RitCommandes } from "./commandes.js";
import { Rituels } from "./onglet-rituels.js";
import { RitPdf } from "./pdf.js";
import { COULEURS_DES_FICHES } from "./rituels-couleurs.js";
import { ritNiveau, ritPalier } from "./rituels-multi-niveaux.js";
import { ritPrefs, ritRegler } from "./rituels.js";
import { serieFiltree } from "./textes-mis-en-forme.js";

/** Les couleurs propres à la fiche imprimée d'un rituel : mentions discrètes, repères (numéros, compte de mots) et
 *  ligne des champs à remplir. */
const COULEURS_DE_LA_FICHE = Object.freeze({
  discret: "#6b7580",
  repere: "#8a939c",
  ligneDesChamps: "#555",
});

/** Ce qui contient des boutons à brancher : de quoi les retrouver par un sélecteur. @typedef {{querySelectorAll: (selecteur: string) => NodeListOf<HTMLElement>}} ConteneurDeBoutons */
/** Les données d'un tirage : leur forme dépend du rituel qui les a tirées (cartes, nombre, problème, mots), et la
 *  mémoire les garde sans les lire. @typedef {*} DonneesDeTirage */
/** Une série tirée : la clé qui la rend valable et ses données. @typedef {{cle: string, data: DonneesDeTirage}} SerieEnMemoire */
/** Une série gardée : ses données, le niveau et le palier du moment, et le jour où elle l'a été.
 *  @typedef {{data: DonneesDeTirage, niveau: string, palier: string, le: string}} SerieGardee */
/** Les membres de la mémoire des séries.
 *  @typedef {{memoire: Record<string, SerieEnMemoire>, cle: (id: string) => string, verrous: () => Record<string, SerieGardee>,
 *    verrou: (id: string) => ?SerieGardee, prendre: <T>(id: string, cle: string, gen: () => T) => T,
 *    poser: (id: string, cle: string, data: DonneesDeTirage) => void, oublier: (id: string) => void, oublierPartout: (id: string) => void,
 *    serieCourante: (id: string) => DonneesDeTirage,
 *    verrouiller: (id: string, actif: boolean) => void, boutons: (id: string) => string,
 *    brancher: (racine: ConteneurDeBoutons, id: string, apres: () => void) => void}} MembresDeMemoire */

/** La mémoire des séries des rituels : la série tirée reste la même quand on change d'onglet ; « Garder » la verrouille, même après fermeture.
 *  @type {MembresDeMemoire & ThisType<MembresDeMemoire>} */
const RitMemo = {
  memoire: {},
  /** La clé d'une série gardée : le rituel, le niveau, le palier et la source. @param {string} id */
  cle(id) {
    // la portée (période, objectifs) vient de la progression, inscrite auprès de l'onglet (elle importe cette mémoire)
    const progression = Rituels.inscrits.progression;
    return JSON.stringify([id, ritNiveau(), ritPalier(), progression ? progression.scope(id) : ""]);
  },
  /** Les séries gardées (par clé), filtrées : leurs textes se posent à l'écran sans autre contrôle. */
  verrous() {
    const gardees = Object.entries(ritPrefs().verrous || {});
    return Object.fromEntries(gardees.map(([cle, serie]) => [cle, serieFiltree(serie)]));
  },
  /** La série gardée du rituel, filtrée, ou null. @param {string} id */
  verrou(id) {
    const serie = ritPrefs().verrous?.[this.cle(id)];
    return serie ? serieFiltree(serie) : null;
  },
  /** Rend la série gardée, sinon celle en mémoire si la clé n'a pas changé, sinon en génère une nouvelle.
   *  @template T @param {string} id @param {string} cle @param {() => T} gen @returns {T} */
  prendre(id, cle, gen) {
    const verrouActuel = this.verrou(id);
    if (verrouActuel?.data) return verrouActuel.data;
    const k = this.cle(id),
      memoire = this.memoire[k];
    if (memoire && memoire.cle === cle) return memoire.data;
    const data = gen();
    this.memoire[k] = { cle, data };
    return data;
  },
  /** Met une série en mémoire. @param {string} id @param {string} cle @param {DonneesDeTirage} data */
  poser(id, cle, data) {
    this.memoire[this.cle(id)] = { cle, data };
  },
  /** Oublie la série en mémoire du rituel (une nouvelle sera tirée). @param {string} id */
  oublier(id) {
    delete this.memoire[this.cle(id)];
  },
  /** Oublie les séries en mémoire du rituel, à tous les niveaux et à tous les paliers. @param {string} id */
  oublierPartout(id) {
    for (const cle of Object.keys(this.memoire)) if (JSON.parse(cle)[0] === id) delete this.memoire[cle];
  },
  /** Les données de la série d'un rituel : celle gardée, sinon celle tirée et restée en mémoire, sinon rien. @param {string} id */
  serieCourante(id) {
    return (this.verrou(id) || this.memoire[this.cle(id)])?.data;
  },
  /** Garde ou libère la série du rituel (le nombre du jour et la fleur des nombres partagent la même).
   *  @param {string} id @param {boolean} actif */
  verrouiller(id, actif) {
    const k = this.cle(id),
      data = this.memoire[k]?.data;
    ritRegler(x => {
      x.verrous = { ...(x.verrous || {}) };
      if (actif && data)
        x.verrous[k] = {
          data: JSON.parse(JSON.stringify(data)),
          niveau: ritNiveau(),
          palier: ritPalier(),
          le: texteDeLaDate(maintenant()),
        };
      else delete x.verrous[k];
    });
    toast(
      actif
        ? "Série gardée : elle ne changera plus jusqu'à ce que vous la libériez."
        : "Série libérée : le dé en tire une autre."
    );
    /* nombre du jour et fleur des nombres partagent la série gardée */
    if (!["nombre", "fleur"].includes(id)) return;
    const autre = id === "nombre" ? "fleur" : "nombre",
      verrouActuel = this.verrou(id);
    ritRegler(prefs => {
      prefs.verrous = { ...(prefs.verrous || {}) };
      if (actif && verrouActuel)
        prefs.verrous[this.cle(autre)] = {
          ...verrouActuel,
          data: {
            ...verrouActuel.data,
            decimales:
              verrouActuel.data.decimales ?? Math.min(3, (String(verrouActuel.data.n).split(".")[1] || "").length),
          },
        };
      else delete prefs.verrous[this.cle(autre)];
    });
  },
  /** Le bouton « Garder cette série » / « Libérer cette série ». @param {string} id */
  boutons(id) {
    const verrouActuel = this.verrou(id);
    return RitCommandes.html(
      verrouActuel ? "verrou" : "deverrou",
      verrouActuel ? "Libérer cette série" : "Garder cette série",
      {
        etat: !!verrouActuel,
        attrs: html`data-ver="${verrouActuel ? "0" : "1"}" data-tour="rituels.garder"`,
      }
    );
  },
  /** Branche le bouton pour garder ou libérer la série, puis redessine.
   *  @param {ConteneurDeBoutons} racine @param {string} id @param {() => void} apres */
  brancher(racine, id, apres) {
    racine.querySelectorAll("[data-ver]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.verrouiller(id, bouton.dataset.ver === "1");
          apres();
        })
    );
  },
};

/* ---------- impression : un iframe caché, les polices de l'appli ---------- */
const RIT_PRINT_CSS = `
*{box-sizing:border-box}body{margin:0;font-family:"Glacis Lecture",sans-serif;color:${COULEURS_DES_FICHES.encre};-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{height:276mm;display:flex;flex-direction:column;page-break-after:always;overflow:hidden}.page:last-child{page-break-after:auto}
.fiche{flex:1;display:flex;flex-direction:column;gap:4mm;min-height:0}
.page.pageDeuxFiches .fiche{flex:0 0 136mm;height:136mm}.page.pageDeuxFiches .fiche+.fiche{border-top:1.5px dashed ${COULEURS_DES_FICHES.decoupe};padding-top:5mm}
.ficheEnTete{display:flex;justify-content:space-between;align-items:flex-end;gap:6mm;border-bottom:2.5px solid ${COULEURS_DES_FICHES.encre};padding-bottom:2mm}
.ficheEnTete h1{font-size:19pt;margin:0;line-height:1.1}.ficheEnTete .ficheNiveau{font-size:10pt;color:${COULEURS_DE_LA_FICHE.discret};font-weight:400;margin-left:2mm}
.champs{font-size:12pt;white-space:nowrap}.champs span{display:inline-block;border-bottom:1.5px dotted ${COULEURS_DE_LA_FICHE.ligneDesChamps};width:38mm;margin:0 4mm 0 1.5mm}
.consigne{font-size:14pt;font-weight:700;margin:0}
.grille{display:grid;grid-template-columns:repeat(var(--c,2),1fr);gap:var(--g,5mm) 10mm;font-size:var(--fs,20pt);align-content:start}
.itemFiche{display:flex;align-items:center;gap:3mm;line-height:1.2;min-height:12mm}.itemFiche .numeroDeQuestion{font-size:9pt;color:${COULEURS_DE_LA_FICHE.repere};min-width:5mm;text-align:right}
.itemFiche.itemQuestion{flex-wrap:wrap}.itemFiche.itemQuestion .ligneDeReponse{flex-basis:100%;border-bottom:1.5px dotted ${COULEURS_DE_LA_FICHE.discret};height:10mm;margin-left:8mm}
.caseReponseVide{display:inline-block;width:15mm;height:11mm;border:1.8px solid ${COULEURS_DES_FICHES.encre};border-radius:2mm;vertical-align:middle;margin:0 1mm}
.fichePied{margin-top:auto;display:flex;justify-content:space-between;gap:6mm;font-size:12pt;border-top:1.5px solid ${COULEURS_DES_FICHES.encre};padding-top:2mm}
.pageCorrection .grille{--fs:13pt;--g:2mm}.pageCorrection h1{font-size:15pt}
.lectureGrilleMots{display:grid;grid-template-columns:repeat(var(--c,5),1fr) 12mm;font-size:var(--fs,22pt);row-gap:3.5mm;align-items:baseline}
.lectureGrilleMots .compteDeMots{font-size:10pt;color:${COULEURS_DE_LA_FICHE.repere};text-align:right;border-left:1.5px solid ${COULEURS_DES_FICHES.filet};padding-left:2mm}
.score{display:flex;gap:10mm}.score b{display:inline-block;width:22mm;border-bottom:1.5px solid ${COULEURS_DES_FICHES.encre}}
small{font-size:.6em;color:${COULEURS_DE_LA_FICHE.discret}}
`;
/* Imprime la fiche ; si « Enregistrer en PDF » l'a demandé (rituels/pdf.js), la prépare sans imprimer et la convertit */
/** Imprime la fiche préparée ; si « Enregistrer en PDF » l'a demandé (pdf.js), la prépare sans imprimer et la convertit.
 * @param {{titre: string, html: string, css?: string, page?: string}} info la fiche à imprimer
 */
function ritImprimer(info) {
  const attente = RitPdf.attente;
  if (!attente) return ritPreparerFiche(info);
  RitPdf.retablir({ attente: null });
  const avant = window.__sansImpression;
  window.__sansImpression = true;
  try {
    ritPreparerFiche(info);
  } finally {
    window.__sansImpression = avant;
  }
  // Le choix du fichier est déclenché par la validation du dialogue d'options.
  attente.pdf = RitPdf.produire(/** @type {Document} */ (ritImprimer.dernier), info.titre);
  attente.pdf.catch(() => {});
}
/** Le document du cadre caché que `ritPreparerFiche` vient de remplir et que `RitPdf.produire` convertit en PDF.
 *  @type {Document | null | undefined} */
ritImprimer.dernier = undefined;
/** Prépare la fiche dans un cadre caché (polices de l'appli comprises) et lance l'impression, sauf pour un PDF.
 *  @param {{titre: string, html: string, css?: string, page?: string}} fiche */
function ritPreparerFiche({ titre, html: corpsHtml, css = "", page = "A4 portrait" }) {
  const polices = [...document.styleSheets]
    .flatMap(feuille => {
      try {
        return [...feuille.cssRules];
      } catch {
        return [];
      }
    })
    .filter(regle => regle.type === CSSRule.FONT_FACE_RULE)
    .map(regle => regle.cssText)
    .join("\n");
  document.getElementById("cadreImpressionRituel")?.remove();
  const cadre = el("iframe", { id: "cadreImpressionRituel", title: "Impression" });
  cadre.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none";
  document.body.append(cadre);
  const doc = /** @type {Document} */ (cadre.contentDocument);
  doc.open();
  doc.write(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(titre)}</title><style>${feuilleDeCharte()}\n${polices}${RIT_PRINT_CSS}${css}@page{size:${page};margin:10mm}</style></head><body>${corpsHtml}</body></html>`
  );
  doc.close();
  ritImprimer.dernier = doc;
  if (window.__sansImpression) return;
  (doc.fonts?.ready || Promise.resolve()).then(() =>
    setTimeout(() => {
      try {
        /** @type {Window} */ (cadre.contentWindow).focus();
        /** @type {Window} */ (cadre.contentWindow).print();
      } catch (e) {
        toast(html`Impression impossible : ${/** @type {Error} */ (e).message}`, "warn");
      }
    }, 200)
  );
}
/** L'en-tête d'une fiche élève : titre, niveau, prénom et date à remplir.
 * @param {string} titre
 * @param {string} [niveau]
 * @returns {string} le morceau html de l'en-tête
 */
const ritTete = (titre, niveau) =>
  html`<div class="ficheEnTete"><h1>${titre}<span class="ficheNiveau">${niveau || ""}</span></h1><div class="champs">Prénom :<span></span>Date :<span></span></div></div>`;
/** Une question en html imprimable : les trous deviennent des cases ; sinon une ligne pour répondre.
 *  @param {string} question @param {number} i son rang dans la série @returns {string} */
function ritItem(question, i) {
  const trou = /…/.test(question),
    questionHtml = String(question).replace(/…/g, '<span class="caseReponseVide"></span>');
  return trou
    ? html`<div class="itemFiche"><span class="numeroDeQuestion">${i + 1}</span><span>${html.brut(questionHtml)}</span></div>`
    : html`<div class="itemFiche itemQuestion"><span class="numeroDeQuestion">${i + 1}</span><span>${html.brut(questionHtml)}</span><span class="ligneDeReponse"></span></div>`;
}
/** La taille du texte d'une fiche, en points : plus il y a de questions, plus il est petit ; deux fiches par page le réduisent encore.
 *  @param {number} nombre le nombre de questions @param {boolean} deux deux fiches par page @returns {number} */
const taillePoliceDeLaFiche = (nombre, deux) => {
  if (deux) {
    if (nombre > 12) return 13;
    return nombre > 8 ? 15 : 17;
  }
  if (nombre > 20) return 15;
  return nombre > 12 ? 18 : 22;
};
/** Ouvre la fenêtre d'impression d'une série de cartes (fiche avec prénom, date et cases à remplir, corrigé en option).
 * `tete` et `pied` sont des morceaux html (ou rien) ; chaque carte garde sa question et sa réponse en HTML.
 * @param {{titre: string, consigne: string, cartes: Array<{question: string, reponse: string}>, pied?: string, tete?: string}} o
 * @returns {Promise<void>}
 */
async function ritImprimerCartes({ titre, consigne, cartes, pied = "", tete = "" }) {
  const n = cartes.length,
    petit = n <= 12;
  const reponse = /** @type {?{deux: boolean, cor: boolean}} */ (
    await Dialogue.ouvrir(
      html`<h3>${svg("imprimer", "iconeSvg iconeDansTexte")}Imprimer : ${titre}</h3>
    <p class="small">${n} question${n > 1 ? "s" : ""} · fiche avec prénom et date, cases à remplir.</p>
    <label class="caseACocher"><input type="checkbox" id="impressionDeuxFleurs"${petit ? html` checked` : ""}> deux fiches par page (à couper en deux)</label>
    <label class="caseACocher"><input type="checkbox" id="impressionPageCorrection"> ajouter une page de correction</label>
    <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Imprimer</button></div>`,
      (/** @type {HTMLElement} */ boite, /** @type {(reponse: ?{deux: boolean, cor: boolean}) => void} */ fermer) => {
        elementExige("[data-annuler]", boite).onclick = () => fermer(null);
        elementExige("[data-ok]", boite).onclick = () =>
          fermer({
            deux: /** @type {HTMLInputElement} */ ($("#impressionDeuxFleurs", boite)).checked,
            cor: /** @type {HTMLInputElement} */ ($("#impressionPageCorrection", boite)).checked,
          });
      }
    )
  );
  if (!reponse) return;
  const niveau = ritNiveau(),
    deux = reponse.deux,
    colonnes = n <= 6 && !deux ? 1 : 2;
  const taillePolice = taillePoliceDeLaFiche(n, deux);
  const fiche =
    () => html`<div class="fiche">${ritTete(titre, niveau)}${tete}${consigne ? html`<p class="consigne">✏️ ${consigne}</p>` : ""}
    <div class="grille" style="--c:${colonnes};--fs:${taillePolice}pt;--g:${deux ? 2.5 : 5}mm">${cartes.map((carte, i) => ritItem(carte.question, i))}</div>${pied ? html`<div class="fichePied">${pied}</div>` : ""}</div>`;
  let corps = deux
    ? html`<div class="page pageDeuxFiches">${fiche()}${fiche()}</div>`
    : html`<div class="page">${fiche()}</div>`;
  if (reponse.cor)
    corps = html`${corps}<div class="page pageCorrection"><div class="fiche"><div class="ficheEnTete"><h1>Correction : ${titre}<span class="ficheNiveau">${niveau}</span></h1></div>
    <div class="grille" style="--c:2">${cartes.map((carte, i) => ritReponse(carte.reponse, i))}</div></div></div>`;
  ritImprimer({ titre, html: corps });
}
/** Une réponse du corrigé, numérotée. @param {string} reponseHtml la réponse de la carte, déjà en HTML @param {number} i @returns {string} */
const ritReponse = (reponseHtml, i) =>
  html`<div class="itemFiche"><span class="numeroDeQuestion">${i + 1}</span><span>${html.brut(reponseHtml)}</span></div>`;

export { RitMemo, ritImprimer, ritTete, ritImprimerCartes };
