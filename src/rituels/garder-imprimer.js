/* RITUELS : garder la série en cours, la verrouiller, l'imprimer
   · la série tirée reste la même quand on change d'onglet (tant que le niveau et le palier ne changent pas)
   · 🔒 Garder : elle ne change plus du tout, même après fermeture (prefs.rituels.verrous)
   · 🖨 Imprimer : fiche élève (prénom, date, cases à remplir), une ou deux par page, corrigé en option
   Couche : fonctions (rituels/).
   Données : lit et écrit prefs.rituels.verrous (les séries gardées, par ritPrefs et ritRegler) ; les séries tirées ne vivent qu'en mémoire (RitMemo.mem).
   Accroches : aucune.
   Pourquoi ainsi : Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */
import { Dialogue } from "../coeur/dialogues.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html } from "../coeur/page.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { RitCommandes } from "./commandes.js";
import { Rituels } from "./onglet-rituels.js";
import { RitPdf } from "./pdf.js";
import { ritNiveau, ritPalier } from "./rituels-multi-niveaux.js";
import { ritPrefs, ritRegler } from "./rituels.js";

/** La mémoire des séries des rituels : la série tirée reste la même quand on change d'onglet ; « Garder » la verrouille, même après fermeture. */
const RitMemo = {
  mem: {},
  /** La clé d'une série gardée : le rituel, le niveau, le palier et la source. */
  cle(id) {
    // la portée (période, objectifs) vient de la progression, inscrite auprès de l'onglet (elle importe cette mémoire)
    const progression = Rituels.inscrits.progression;
    return JSON.stringify([id, ritNiveau(), ritPalier(), progression ? progression.scope(id) : ""]);
  },
  verrous() {
    return ritPrefs().verrous || {};
  },
  verrou(id) {
    return this.verrous()[this.cle(id)] || null;
  },
  /** Rend la série gardée, sinon celle en mémoire si la clé n'a pas changé, sinon en génère une nouvelle. */
  prendre(id, cle, gen) {
    const verrouActuel = this.verrou(id);
    if (verrouActuel?.data) return verrouActuel.data;
    const k = this.cle(id),
      memoire = this.mem[k];
    if (memoire && memoire.cle === cle) return memoire.data;
    const data = gen();
    this.mem[k] = { cle, data };
    return data;
  },
  poser(id, cle, data) {
    this.mem[this.cle(id)] = { cle, data };
  },
  oublier(id) {
    delete this.mem[this.cle(id)];
  },
  /** Garde ou libère la série du rituel (le nombre du jour et la fleur des nombres partagent la même). */
  verrouiller(id, actif) {
    const k = this.cle(id),
      data = this.mem[k]?.data;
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
        : "Série libérée : « 🎲 Nouveau » en tire une autre."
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
  /** Le bouton « Garder cette série » / « Libérer cette série ». */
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
  /** Branche le bouton pour garder ou libérer la série, puis redessine. */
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
*{box-sizing:border-box}body{margin:0;font-family:"Glacis Lecture",sans-serif;color:#1d2733;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{height:276mm;display:flex;flex-direction:column;page-break-after:always;overflow:hidden}.page:last-child{page-break-after:auto}
.fiche{flex:1;display:flex;flex-direction:column;gap:4mm;min-height:0}
.page.pageDeuxFiches .fiche{flex:0 0 136mm;height:136mm}.page.pageDeuxFiches .fiche+.fiche{border-top:1.5px dashed #9aa3ad;padding-top:5mm}
.ficheEnTete{display:flex;justify-content:space-between;align-items:flex-end;gap:6mm;border-bottom:2.5px solid #1d2733;padding-bottom:2mm}
.ficheEnTete h1{font-size:19pt;margin:0;line-height:1.1}.ficheEnTete .ficheNiveau{font-size:10pt;color:#6b7580;font-weight:400;margin-left:2mm}
.champs{font-size:12pt;white-space:nowrap}.champs span{display:inline-block;border-bottom:1.5px dotted #555;width:38mm;margin:0 4mm 0 1.5mm}
.consigne{font-size:14pt;font-weight:700;margin:0}
.grille{display:grid;grid-template-columns:repeat(var(--c,2),1fr);gap:var(--g,5mm) 10mm;font-size:var(--fs,20pt);align-content:start}
.itemFiche{display:flex;align-items:center;gap:3mm;line-height:1.2;min-height:12mm}.itemFiche .n{font-size:9pt;color:#8a939c;min-width:5mm;text-align:right}
.itemFiche.itemQuestion{flex-wrap:wrap}.itemFiche.itemQuestion .lig{flex-basis:100%;border-bottom:1.5px dotted #6b7580;height:10mm;margin-left:8mm}
.caseReponseVide{display:inline-block;width:15mm;height:11mm;border:1.8px solid #1d2733;border-radius:2mm;vertical-align:middle;margin:0 1mm}
.fichePied{margin-top:auto;display:flex;justify-content:space-between;gap:6mm;font-size:12pt;border-top:1.5px solid #1d2733;padding-top:2mm}
.pageCorrection .grille{--fs:13pt;--g:2mm}.pageCorrection h1{font-size:15pt}
.lectureGrilleMots{display:grid;grid-template-columns:repeat(var(--c,5),1fr) 12mm;font-size:var(--fs,22pt);row-gap:3.5mm;align-items:baseline}
.lectureGrilleMots .cpt{font-size:10pt;color:#8a939c;text-align:right;border-left:1.5px solid #c7ced5;padding-left:2mm}
.score{display:flex;gap:10mm}.score b{display:inline-block;width:22mm;border-bottom:1.5px solid #1d2733}
small{font-size:.6em;color:#6b7580}
`;
/* Imprime la fiche ; si « Enregistrer en PDF » l'a demandé (rituels/pdf.js), la prépare sans imprimer et la convertit */
/** Imprime la fiche préparée ; si « Enregistrer en PDF » l'a demandé (pdf.js), la prépare sans imprimer et la convertit.
 * @param {object} info la fiche à imprimer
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
  attente.pdf = RitPdf.produire(ritImprimer.dernier, info.titre);
  attente.pdf.catch(() => {});
}
/** Le document du cadre caché que `ritPreparerFiche` vient de remplir et que `RitPdf.produire` convertit en PDF.
 *  @type {Document | null | undefined} */
ritImprimer.dernier = undefined;
/** Prépare la fiche dans un cadre caché (polices de l'appli comprises) et lance l'impression, sauf pour un PDF. */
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
  document.getElementById("ritPrintF")?.remove();
  const cadre = el("iframe", { id: "ritPrintF", title: "Impression" });
  cadre.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none";
  document.body.append(cadre);
  const doc = cadre.contentDocument;
  doc.open();
  doc.write(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(titre)}</title><style>${polices}${RIT_PRINT_CSS}${css}@page{size:${page};margin:10mm}</style></head><body>${corpsHtml}</body></html>`
  );
  doc.close();
  ritImprimer.dernier = doc;
  if (window.__sansImpression) return;
  (doc.fonts?.ready || Promise.resolve()).then(() =>
    setTimeout(() => {
      try {
        cadre.contentWindow.focus();
        cadre.contentWindow.print();
      } catch (e) {
        toast(html`Impression impossible : ${e.message}`, "warn");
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
/* question → html imprimable : les trous deviennent des cases ; sinon une ligne pour répondre */
function ritItem(question, i) {
  let questionHtml = String(question).replace(/<i class=['"]eqT['"]>…<\/i>/g, '<span class="caseReponseVide"></span>');
  const trou = /class="caseReponseVide"/.test(questionHtml) || /…/.test(questionHtml);
  questionHtml = questionHtml.replace(/…/g, '<span class="caseReponseVide"></span>');
  return trou
    ? html`<div class="itemFiche"><span class="n">${i + 1}</span><span>${html.brut(questionHtml)}</span></div>`
    : html`<div class="itemFiche itemQuestion"><span class="n">${i + 1}</span><span>${html.brut(questionHtml)}</span><span class="lig"></span></div>`;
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
 * @param {{titre: string, consigne: string, cartes: object[], pied?: string, tete?: string}} o
 * @returns {Promise<void>}
 */
async function ritImprimerCartes({ titre, consigne, cartes, pied = "", tete = "" }) {
  const n = cartes.length,
    petit = n <= 12;
  const reponse = await Dialogue.ouvrir(
    html`<h3>🖨 Imprimer : ${titre}</h3>
    <p class="small">${n} question${n > 1 ? "s" : ""} · fiche avec prénom et date, cases à remplir.</p>
    <label class="caseACocher"><input type="checkbox" id="ipDeux"${petit ? html` checked` : ""}> deux fiches par page (à couper en deux)</label>
    <label class="caseACocher"><input type="checkbox" id="impressionPageCorrection"> ajouter une page de correction</label>
    <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Imprimer</button></div>`,
    (boite, fermer) => {
      $("[data-annuler]", boite).onclick = () => fermer(null);
      $("[data-ok]", boite).onclick = () =>
        fermer({ deux: $("#ipDeux", boite).checked, cor: $("#impressionPageCorrection", boite).checked });
    }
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
  html`<div class="itemFiche"><span class="n">${i + 1}</span><span>${html.brut(reponseHtml)}</span></div>`;

export { RitMemo, ritImprimer, ritTete, ritImprimerCartes };
