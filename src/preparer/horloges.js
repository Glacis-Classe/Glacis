/* PRÉPARER › HORLOGES : fiches « lire l'heure » / « placer les aiguilles »
   Couche : fonctions (preparer/) ; outil de Préparer (Preparer.declarerOutil), fiche par A4 (commun-a4.js).
   Données : lit et écrit reglages/preferences.json, section « prep », clé « horloges » (par A4).
   Accroches : aucune. */
import { $, html } from "../coeur/page.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { Preparer } from "./preparer.js";

const HG_TAILLES = {
  grande: { nom: "Grandes (6 par page)", colonnes: 2, rangees: 3 },
  moyenne: { nom: "Moyennes (12 par page)", colonnes: 3, rangees: 4 },
  petite: { nom: "Petites (20 par page)", colonnes: 4, rangees: 5 },
};
/** Les réglages de départ d'une feuille d'horloges. */
const HG_DEF = () => ({
  sens: "lire",
  moment: "matin",
  min: { h: true, demi: true, quart: false, cinq: false, une: false },
  taille: "moyenne",
  nombreHorloges: 12,
  couleurHeures: "#d23b3b",
  couleurMinutes: "#2f6fd6",
  chiffres: true,
  heures: [],
});
/* les heures qu'on peut tirer : le matin, l'après-midi ou toute la journée */
function heuresDuMoment(moment) {
  if (moment === "matin") return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  if (moment === "apm") return [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
  return [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
}

/* le titre et la consigne de la fiche, selon qu'on lit l'heure, qu'on place les aiguilles ou les deux */
function titreEtConsigne(sens) {
  if (sens === "lire") return ["Lire l'heure", "Écris l'heure sous chaque horloge."];
  if (sens === "placer")
    return ["Placer les aiguilles", `Dessine la petite aiguille (heures) et la grande aiguille (minutes).`];
  return ["Les horloges", "Écris l'heure, ou dessine les aiguilles."];
}

/** Préparer › Horloges : fiche d'horloges à lire ou à régler, son corrigé, ses réglages (prefs.prep.horloges). */
const GenHorloges = {
  modele() {
    return A4.lire("horloges", HG_DEF);
  },
  /** Modifie les réglages, puis redessine (et refait le tirage si besoin). */
  regler(action, form = true, tirer = false) {
    const modele = this.modele();
    action(modele);
    if (tirer || !modele.heures?.length || modele.heures.length !== modele.nombreHorloges)
      modele.heures = this.tirer(modele);
    A4.ecrire("horloges", modele);
    if (form) this.formulaire();
    this.apercu();
  },
  /** Les minutes possibles selon le niveau de difficulté. */
  minutesPossibles(modele) {
    const minutesSet = new Set();
    if (modele.min.h) minutesSet.add(0);
    if (modele.min.demi) minutesSet.add(30);
    if (modele.min.quart) {
      minutesSet.add(15);
      minutesSet.add(45);
    }
    if (modele.min.cinq) for (let x = 0; x < 60; x += 5) minutesSet.add(x);
    if (modele.min.une) for (let x = 0; x < 60; x++) minutesSet.add(x);
    return minutesSet.size ? [...minutesSet] : [0];
  },
  /** Tire au hasard les heures à lire. */
  tirer(modele) {
    const mins = this.minutesPossibles(modele),
      heures = heuresDuMoment(modele.moment);
    const out = [],
      vus = new Set(),
      sens = ["lire", "placer"];
    for (let k = 0, essais = 0; k < modele.nombreHorloges && essais < 2000; essais++) {
      const h = heures[A4.hasard(heures.length)],
        minutes = mins[A4.hasard(mins.length)],
        cle = (h % 12) + ":" + minutes;
      if (vus.has(cle) && vus.size < heures.length * mins.length * 0.8) continue;
      vus.add(cle);
      out.push({ h, minutes: minutes, sens: modele.sens === "mixte" ? sens[k % 2] : modele.sens });
      k++;
    }
    return out;
  },
  /* le moment de la journée d'une heure : le matin, l'après-midi ou le soir */
  moment(h) {
    if (h < 12) return "le matin";
    if (h < 18) return "l'après-midi";
    return "le soir";
  },
  texte(h, minutes) {
    return `${h} h ${String(minutes).padStart(2, "0")}`;
  },
  /* une horloge en SVG (aiguilles = true pour les dessiner) */
  horloge(modele, h, minutes, aiguilles) {
    const cinq = modele.min.cinq || modele.min.une,
      dessin = [`<svg viewBox="${cinq ? "-128 -128 256 256" : "-108 -108 216 216"}" class="horlogeFicheDessin">`];
    // le cadran : 60 graduations, plus épaisses toutes les cinq minutes
    dessin.push(`<circle r="100" fill="#fff" stroke="#1d2733" stroke-width="4"/>`);
    for (let k = 0; k < 60; k++) {
      const angle = (k * Math.PI) / 30,
        estCinq = k % 5 === 0,
        rayonDebut = estCinq ? 86 : 92;
      dessin.push(
        `<line x1="${(rayonDebut * Math.sin(angle)).toFixed(1)}" y1="${(-rayonDebut * Math.cos(angle)).toFixed(1)}"` +
          ` x2="${(97 * Math.sin(angle)).toFixed(1)}" y2="${(-97 * Math.cos(angle)).toFixed(1)}" stroke="#1d2733" stroke-width="${estCinq ? 3.2 : 1.3}"/>`
      );
    }
    // les chiffres des heures, puis (au besoin) les minutes autour du cadran
    if (modele.chiffres)
      for (let k = 1; k <= 12; k++) {
        const angle = (k * Math.PI) / 6;
        dessin.push(
          `<text x="${(72 * Math.sin(angle)).toFixed(1)}" y="${(-72 * Math.cos(angle) + 7.5).toFixed(1)}"` +
            ` text-anchor="middle" font-size="21" font-family="Glacis Lecture" font-weight="700" fill="#1d2733">${k}</text>`
        );
      }
    if (cinq)
      for (let k = 0; k < 12; k++) {
        const angle = (k * Math.PI) / 6;
        dessin.push(
          `<text x="${(114 * Math.sin(angle)).toFixed(1)}" y="${(-114 * Math.cos(angle) + 4.5).toFixed(1)}"` +
            ` text-anchor="middle" font-size="12.5" font-family="Glacis Lecture" fill="#6b7480">${String(k * 5).padStart(2, "0")}</text>`
        );
      }
    // les aiguilles : la petite (heures), puis la grande (minutes)
    if (aiguilles) {
      const angleMinutes = (minutes * Math.PI) / 30,
        angleHeures = (((h % 12) + minutes / 60) * Math.PI) / 6;
      dessin.push(
        `<line x1="0" y1="0" x2="${(52 * Math.sin(angleHeures)).toFixed(1)}" y2="${(-52 * Math.cos(angleHeures)).toFixed(1)}"` +
          ` stroke="${modele.couleurHeures}" stroke-width="9" stroke-linecap="round"/>`
      );
      dessin.push(
        `<line x1="0" y1="0" x2="${(80 * Math.sin(angleMinutes)).toFixed(1)}" y2="${(-80 * Math.cos(angleMinutes)).toFixed(1)}"` +
          ` stroke="${modele.couleurMinutes}" stroke-width="5.5" stroke-linecap="round"/>`
      );
    }
    dessin.push(`<circle r="5.5" fill="#1d2733"/></svg>`);
    return dessin.join("");
  },
  /* une case de la fiche : le numéro, l'horloge, puis l'heure à écrire, la réponse ou l'heure à placer */
  celluleHtml(modele, heure, numero, corrige, dit) {
    const lire = heure.sens === "lire";
    return `<div class="horlogeCellule"><span class="horlogeNumero">${numero}</span>${this.horloge(modele, heure.h, heure.minutes, lire || corrige)}
          <div class="horlogeTexteHeure">${this.reponseHtml(heure, lire, corrige)}${dit ? `<span class="horlogeMoment">${this.moment(heure.h)}</span>` : ""}</div></div>`;
  },
  /* sous l'horloge : deux traits pour écrire l'heure, la réponse au corrigé, ou l'heure dont on place les aiguilles */
  reponseHtml(heure, lire, corrige) {
    if (!lire) return `<b>${this.texte(heure.h, heure.minutes)}</b>`;
    if (corrige) return `<b class="horlogeFicheReponse">${this.texte(heure.h, heure.minutes)}</b>`;
    return `<span class="horlogeLigne"></span> h <span class="horlogeLigne"></span>`;
  },
  /** Construit les pages d'horloges (et le corrigé). */
  pages(modele, cor) {
    const taille = HG_TAILLES[modele.taille] || HG_TAILLES.moyenne,
      par = taille.colonnes * taille.rangees,
      pages = [],
      dit = modele.moment !== "matin";
    const [titre, sous] = titreEtConsigne(modele.sens);
    for (let numeroPage = 0; numeroPage * par < modele.heures.length; numeroPage++) {
      const cel = modele.heures
        .slice(numeroPage * par, (numeroPage + 1) * par)
        .map((heure, i) => this.celluleHtml(modele, heure, numeroPage * par + i + 1, cor, dit))
        .join("");
      pages.push(
        A4.page(
          `${A4.tete(titre, sous, cor)}` +
            `<div class="horlogeGrille t-${modele.taille}" style="grid-template-columns:repeat(${taille.colonnes},1fr);` +
            `grid-template-rows:repeat(${taille.rangees},1fr)">${cel}</div>`
        )
      );
    }
    return pages;
  },
  CSS: `.horlogeGrille{flex:1;display:grid;gap:3mm 5mm;min-height:0}
.horlogeCellule{display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;min-height:0}
.horlogeFicheDessin{flex:1;min-height:0;width:100%;max-width:100%}
.horlogeNumero{position:absolute;left:0;top:0;font-size:10pt;color:#8a929c;font-weight:700}
.horlogeTexteHeure{font-size:14pt;margin-top:1.5mm;display:flex;flex-direction:column;align-items:center;gap:.3mm;white-space:nowrap}
.t-petite .horlogeTexteHeure{font-size:11.5pt}.t-grande .horlogeTexteHeure{font-size:17pt}
.horlogeLigne{display:inline-block;width:12mm;border-bottom:1.4px solid #1d2733;vertical-align:baseline}
.t-petite .horlogeLigne{width:9mm}
.horlogeMoment{font-size:.75em;color:#5a6470}
.horlogeFicheReponse{color:#c23b3b}`,
  /** Dessine l'écran dans la zone donnée. */
  rendre(zone, barre) {
    this.zone = zone;
    const tirageHtml = BarreSortie.de("hgTir", "Nouveau tirage");
    const corrigeHtml = BarreSortie.corrige({ voir: "hgVoirC", imprimer: "hgImpC" }, "Horloges");
    const imprimerHtml = BarreSortie.imprimer("hgImp", "Imprimer la fiche", "Horloges");
    zone.innerHTML = html`<div class="editeurDisposition"><div class="card editeurFormulaire" id="hgForm"></div><div class="card editeurApercu"><div class="editeurApercuEntete"><b id="hgInfo">\
</b><span style="flex:1"></span>
      ${html.brut(tirageHtml)}${html.brut(corrigeHtml)}${html.brut(imprimerHtml)}</div><div class="meZone a4Zone" id="hgZone"></div></div></div>`;
    $("#hgTir", zone).onclick = () => this.regler(() => {}, false, true);
    $("#hgImp", zone).onclick = () => A4.imprimer("Horloges", this.pages(this.modele(), false), { css: this.CSS });
    $("#hgImpC", zone).onclick = () =>
      A4.imprimer("Horloges - corrigé", this.pages(this.modele(), true), { css: this.CSS });
    $("#hgVoirC", zone).onchange = () => this.apercu();
    if (!this.modele().heures?.length) this.regler(() => {}, false, true);
    this.formulaire();
    this.apercu();
  },
  /** Dessine le formulaire de réglages. */
  formulaire() {
    const formulaire = $("#hgForm", this.zone);
    if (!formulaire) return;
    const modele = this.modele();
    formulaire.innerHTML = this.htmlFormulaire(modele);
    this.brancherFormulaire(formulaire);
  },
  /* le formulaire : l'exercice, les heures, la page */
  htmlFormulaire(modele) {
    // les réglages à boutons (sens, moment, taille), puis les minutes possibles, puis la page
    const sensHtml = A4.seg("sens", modele.sens, [
      ["lire", "Lire l'heure"],
      ["placer", "Placer les aiguilles"],
      ["mixte", "Les deux"],
    ]);
    const momentHtml = A4.seg("moment", modele.moment, [
      ["matin", "Le matin"],
      ["apm", "Après-midi et soir"],
      ["tous", "Toute la journée"],
    ]);
    const tailleHtml = A4.seg(
      "taille",
      modele.taille,
      Object.entries(HG_TAILLES).map(([cle, libelle]) => [cle, libelle.nom])
    );
    const minutes = [
      ["h", "Heures pleines"],
      ["demi", "Demies"],
      ["quart", "Quarts"],
      ["cinq", "De 5 en 5"],
      ["une", "Toutes les minutes"],
    ].map(
      ([cle, libelle]) =>
        html`<label class="caseACocher"><input type="checkbox" data-min="${cle}"${modele.min[cle] ? html` checked` : ""}> ${libelle}</label>`
    );
    return html`<h3>1. L'exercice</h3>
      <div class="editeurLigne"><span>Sens</span>${html.brut(sensHtml)}</div>
      <div class="editeurLigne"><span>Moment</span>${html.brut(momentHtml)}</div>
      <div class="editeurLigne"><span>Minutes</span><div class="editeurChoixCases">${minutes}</div></div>
      <h3>2. Les horloges</h3>
      <div class="editeurLigne"><span>Taille</span>${html.brut(tailleHtml)}</div>
      <div class="editeurLigne"><span>Nombre</span><input aria-label="Nombre" type="number" min="1" max="60" value="${modele.nombreHorloges}" id="horlogeNombre" \
style="width:5rem"> <span class="small">jusqu'à 60 ; les pages s'ajoutent toutes seules</span></div>
      <div class="editeurLigne"><span>Aiguilles</span><label class="caseACocher">heures <input type="color" data-col="couleurHeures" value="${modele.couleurHeures}"></label>\
<label class="caseACocher">minutes <input type="color" data-col="couleurMinutes" value="${modele.couleurMinutes}"></label>
        <button class="btn mini" id="hgNoir" title="Plus lisible en photocopie">Noir pour les deux</button></div>
      <div class="editeurLigne"><span>Cadran</span><label class="caseACocher"><input type="checkbox" id="horlogeChiffres"${modele.chiffres ? html` checked` : ""}> Chiffres de 1 à 12</label></div>
      <p class="small">Avec « de 5 en 5 » ou « toutes les minutes », les minutes (05, 10…) sont écrites autour du cadran. Après-midi : sous chaque horloge, « l'après-midi » ou « le soir » \
indique d'écrire 15 h, 18 h…</p>`;
  },
  /* les réglages de l'exercice */
  brancherFormulaire(formulaire) {
    formulaire.addEventListener("keydown", evenement => evenement.stopPropagation());
    // réglage à choix : nouveau tirage des heures, sauf quand on change seulement la taille
    formulaire.querySelectorAll("[data-k]").forEach(
      bouton =>
        (bouton.onclick = () =>
          this.regler(
            x => {
              x[bouton.dataset.k] = bouton.dataset.v;
            },
            true,
            bouton.dataset.k !== "taille"
          ))
    );
    // minutes possibles (heures pleines, demies, quarts…) : nouveau tirage des heures
    formulaire.querySelectorAll("[data-min]").forEach(
      bouton =>
        (bouton.onchange = () =>
          this.regler(
            x => {
              x.min[bouton.dataset.min] = bouton.checked;
            },
            false,
            true
          ))
    );
    // nombre d'horloges (1 à 60) : nouveau tirage des heures
    $("#horlogeNombre", formulaire).onchange = evenement =>
      this.regler(
        x => {
          x.nombreHorloges = Math.max(1, Math.min(60, +evenement.target.value || 1));
        },
        false,
        true
      );
    // couleur des aiguilles (cH : heures, cM : minutes), sans refaire le formulaire
    formulaire.querySelectorAll("[data-col]").forEach(
      bouton =>
        (bouton.oninput = () =>
          this.regler(x => {
            x[bouton.dataset.col] = bouton.value;
          }, false))
    );
    $("#hgNoir", formulaire).onclick = () =>
      this.regler(x => {
        x.couleurHeures = x.couleurMinutes = "#1d2733";
      });
    $("#horlogeChiffres", formulaire).onchange = evenement =>
      this.regler(x => {
        x.chiffres = evenement.target.checked;
      }, false);
  },
  /** Dessine l'aperçu des pages. */
  apercu() {
    const zone = $("#hgZone", this.zone);
    if (!zone) return;
    const modele = this.modele(),
      cor = $("#hgVoirC", this.zone)?.checked,
      pages = this.pages(modele, cor);
    A4.apercu(zone, pages, { css: this.CSS });
    $("#hgInfo", this.zone).textContent =
      `${modele.heures.length} horloge${modele.heures.length > 1 ? "s" : ""} · ${pages.length} page${pages.length > 1 ? "s" : ""}`;
  },
};
Preparer.declarerOutil("horloges", {
  rang: 50,
  nom: "Horloges",
  icone: "horlogeP",
  aide: "Lire l'heure ou placer les aiguilles : une fiche et son corrigé.",
  rendre: zone => GenHorloges.rendre(zone),
});

export { GenHorloges };
