/* STRUCTURE DE L'ÉCOLE, PROPOSITIONS AUTOMATIQUES : à partir des effectifs et d'un nombre de classes, Glacis cherche
   toutes les structures possibles (classes simples, cours doubles ou triples de niveaux qui se suivent), répartit les
   élèves au mieux, puis présente les meilleures côte à côte ; « Utiliser » en fait un nouveau scénario. Ce module
   dessine l'écran des propositions (réglages, cartes), branche ses boutons et imprime les propositions.
   Couche : fonctions (preparer/). Partie de Structure (structure-ecole.js), ajoutée par Structure.declarerPartie ;
     emploie le calcul (structure-ecole-calcul.js), les morceaux de page (structure-ecole-html.js), la barre de sortie
     et l'impression A4 des documents.
   Données : aucune écriture directe ; « Utiliser » et les réglages passent par Structure.nouveau et Structure.modifier.
   Accroches : aucune.
   Pourquoi ainsi : sorti de structure-ecole.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md
     § 2) ; l'écran des propositions forme un tout, séparé de l'écran des classes. */
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, html } from "../coeur/page.js";
import { dateTexte, maintenant } from "../coeur/temps.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";
import { coursDoublesSouhaites, generationDe, nommer, SE_HORS } from "./structure-ecole-calcul.js";
import {
  alerteDeMoyenneHtml,
  boutonDuVouluHtml,
  boutonsSeulsHtml,
  coursAPlusieursNiveauxTexte,
  etiquettesDeLaPropositionHtml,
  ligneDeClasseHtml,
  segmentDeGenerationHtml,
} from "./structure-ecole-html.js";
import { Structure } from "./structure-ecole.js";

/** La couleur propre aux propositions imprimées : le trait entre deux classes. */
const COULEURS_PROPOSITIONS = Object.freeze({
  separateur: "#d6dbe1",
});

/** @typedef {import("./structure-ecole.js").Scenario} Scenario */
/** @typedef {import("./structure-ecole.js").ReglagesDeRecherche} ReglagesDeRecherche */
/** @typedef {import("./structure-ecole.js").PropositionDeStructure} PropositionDeStructure */
/** @typedef {import("./structure-ecole.js").ResultatDeStructure} ResultatDeStructure */
/** @typedef {import("./structure-ecole.js").MembresDesPropositions} MembresDesPropositions */
/** @typedef {import("./structure-ecole.js").MembresDuCoeurDeStructure} MembresDuCoeurDeStructure */

Structure.declarerPartie(
  /** @type {MembresDesPropositions & ThisType<MembresDesPropositions & MembresDuCoeurDeStructure>} */ ({
    /* ---------- l'affichage ---------- */
    htmlPropos(scenario) {
      const generation = generationDe(scenario),
        calcul = (this._calc = this.proposer(scenario)),
        seuil = scenario.seuil || 26,
        moy = calcul.T / generation.n,
        comptesVoulus = coursDoublesSouhaites(generation);
      const niveauxPresents = scenario.niveaux.filter(
        niveau => (+niveau.effectif || 0) > 0 && !SE_HORS.includes(niveau.n)
      );
      // les réglages de la recherche : nombre de classes, niveaux par classe, cours doubles, tri
      const maxHtml = segmentDeGenerationHtml("max", generation.max, [
        [1, "1 niveau"],
        [2, "2 niveaux"],
        [3, "3 niveaux"],
      ]);
      const triHtml = segmentDeGenerationHtml("tri", generation.tri, [
        ["equilibre", "Les plus équilibrées"],
        ["doubles", "Le moins de cours doubles"],
        ["plus", "Privilégier les cours doubles"],
      ]);
      const voulus = niveauxPresents
        .slice(1)
        .map((niveauSuivant, i) => `${niveauxPresents[i].n}-${niveauSuivant.n}`)
        .map(voulu => boutonDuVouluHtml(voulu, comptesVoulus));
      const imprimerHtml = BarreSortie.imprimer("seImpP", "Imprimer ces propositions", "Propositions de structure", {
        prim: false,
      });
      const horsRepartition = scenario.niveaux.some(niveau => SE_HORS.includes(niveau.n) && +niveau.effectif);
      const sansLesVoulus =
        generation.voulus.length && calcul.liste.length && calcul.liste[0].manque
          ? html`<p class="structureAvertissement">Aucune proposition ne réunit tous les cours doubles souhaités avec ces réglages : \
essayez un autre nombre de classes, « 3 niveaux » ou un minimum par niveau plus bas.</p>`
          : "";
      const propositions = calcul.liste
        .slice(0, generation.voir)
        .map((proposition, i) => this.carteDePropositionHtml(proposition, i, comptesVoulus, seuil));
      const voirPlus = Math.min(6, calcul.liste.length - generation.voir);
      return html`<div class="structurePropositionsGenerees">
        <div class="structureGenerationLigne"><span class="structureGenerationTitre">Classes</span><button class="btn mini" data-ecart-classes="-1">${svg("moins")}</button>\
<b class="structureNombreClasses">${generation.n}</b><button class="btn mini" data-ecart-classes="1">${svg("ajouter")}</button>
          <span class="small">${calcul.T} élèves · moyenne <b>${(moy || 0).toFixed(1).replace(".", ",")}</b>${alerteDeMoyenneHtml(moy, seuil, calcul.T)}</span>
          <span class="structureGenerationTitre">Par classe</span>${maxHtml}</div>
        <div class="structureGenerationLigne"><span class="structureGenerationTitre">Cours double</span>au moins <input type="number" min="1" max="15" value="${generation.min}" \
data-generation-nombre="min" style="width:3.4rem"> élèves par niveau, allégé de <input type="number" min="0" max="6" value="${generation.alleger}" data-generation-nombre="alleger" \
style="width:3.4rem">
          <span class="structureGenerationTitre">Jamais en double</span><span class="structureSeulement">${boutonsSeulsHtml(niveauxPresents, generation)}</span></div>
        <div class="structureGenerationLigne"><span class="structureGenerationTitre">Cours doubles \
souhaités</span><span class="structureSeulement structureVoulus">${voulus.length ? voulus : "—"}</span>
          <span class="small">au moins ce nombre de classes ; pour séparer des élèves, rapprocher deux niveaux…</span></div>
        <div class="structureGenerationLigne"><span class="structureGenerationTitre">Trier</span>${triHtml}<span style="flex:1"></span>${calcul.liste.length > 0 && imprimerHtml}</div>
        ${horsRepartition && html`<p class="small">ULIS et UPE2A ne sont pas réparties : leurs élèves sont comptés dans leur classe de référence.</p>`}
      </div>
      ${sansLesVoulus}
      ${!!calcul.tropDeMotifs && html`<p class="small">Beaucoup de structures possibles : les propositions sont les meilleures parmi les 6 000 premières examinées (les plus simples d'abord).</p>`}
      <div class="structurePropositions">${calcul.liste.length ? propositions : html`<p class="structureVide">${calcul.message || "Aucune proposition."}</p>`}
        ${
          calcul.liste.length > generation.voir &&
          html`<button class="btn structureVoirPlus" id="structureVoirPlusBouton">Voir ${voirPlus} \
propositions de plus (${calcul.liste.length} en tout)</button>`
        }</div>`;
    },
    /* une proposition de structure : ses étiquettes, puis ses classes et leurs effectifs ; « Utiliser » */
    carteDePropositionHtml(proposition, i, comptesVoulus, seuil) {
      const noms = nommer(proposition.classes);
      const classes = proposition.classes.map((repartition, rangClasse) =>
        ligneDeClasseHtml(repartition, proposition.totaux[rangClasse], noms[rangClasse], seuil)
      );
      return html`<div class="structureProposition"><div class="structurePropositionEntete"><b>Proposition ${i + 1}</b><span style="flex:1"></span><button class="btn mini actionPrincipale" \
data-use="${i}">Utiliser</button></div><div class="structureEtiquettes">${etiquettesDeLaPropositionHtml(proposition, comptesVoulus, seuil)}</div>
        <table>${classes}</table></div>`;
    },
    /* change les réglages de la recherche de structures (gen) du scénario courant */
    reglerGen(modifier) {
      return this.modifier(x => {
        x.generation = generationDe(x);
        modifier(/** @type {ReglagesDeRecherche} */ (x.generation));
        x.generation.voir = x.generation.voir || 6;
      });
    },
    lierPropos(zone, scenario) {
      this.brancherReglagesPropos(zone);
      this.brancherChoixPropos(zone, scenario);
    },
    /* le nombre de classes, les niveaux par classe, le minimum par niveau */
    brancherReglagesPropos(zone) {
      zone.querySelectorAll("[data-ecart-classes]").forEach(
        bouton =>
          (bouton.onclick = () =>
            this.reglerGen(generation => {
              generation.n = Math.max(
                1,
                Math.min(60, generation.n + +(/** @type {string} */ (bouton.dataset.ecartClasses)))
              );
              generation.voir = 6;
            }))
      );
      zone.querySelectorAll("[data-generation-cle]").forEach(
        bouton =>
          (bouton.onclick = () =>
            this.reglerGen(generation => {
              const valeur = /** @type {string} */ (bouton.dataset.generationValeur);
              /** @type {Record<string, unknown>} */ (generation)[
                /** @type {string} */ (bouton.dataset.generationCle)
              ] = isNaN(+valeur) ? valeur : +valeur;
              generation.voir = 6;
            }))
      );
      zone.querySelectorAll("[data-generation-nombre]").forEach(
        i =>
          (i.onchange = () =>
            this.reglerGen(generation => {
              /** @type {Record<string, unknown>} */ (generation)[/** @type {string} */ (i.dataset.generationNombre)] =
                Math.max(
                  +(/** @type {HTMLInputElement} */ (i).min),
                  Math.min(
                    +(/** @type {HTMLInputElement} */ (i).max),
                    Math.round(+(/** @type {string} */ (i.value)) || 0)
                  )
                );
              generation.voir = 6;
            }))
      );
    },
    /* jamais en double, cours doubles souhaités, voir plus, imprimer, prendre une structure */
    brancherChoixPropos(zone, scenario) {
      /* « jamais en double » et « cours double souhaité » s'excluent : choisir l'un retire l'autre */
      zone.querySelectorAll("[data-seul]").forEach(
        bouton =>
          (bouton.onclick = () =>
            this.reglerGen(generation => {
              const n = /** @type {string} */ (bouton.dataset.seul),
                actif = !generation.seuls.includes(n);
              generation.seuls = actif ? [...generation.seuls, n] : generation.seuls.filter(niveau => niveau !== n);
              if (actif) generation.voulus = generation.voulus.filter(voulu => !voulu.split("-").includes(n));
              generation.voir = 6;
            }))
      );
      zone.querySelectorAll("[data-voulu]").forEach(
        bouton =>
          (bouton.onclick = () =>
            this.reglerGen(generation => {
              const voulu = /** @type {string} */ (bouton.dataset.voulu),
                actif = !generation.voulus.includes(voulu);
              generation.voulus = actif
                ? [...generation.voulus, voulu]
                : generation.voulus.filter(autreVoulu => autreVoulu !== voulu);
              if (actif) {
                generation.seuls = generation.seuls.filter(niveau => !voulu.split("-").includes(niveau));
                if (generation.max < 2) generation.max = 2;
              }
              generation.voir = 6;
            }))
      );
      zone.querySelectorAll("[data-effectif-voulu]").forEach(
        bouton =>
          (bouton.onclick = () =>
            this.reglerGen(generation => {
              const effectif = /** @type {string} */ (bouton.dataset.effectifVoulu),
                n = (generation.classesVoulues?.[effectif] || 1) + +(/** @type {string} */ (bouton.dataset.ecartVoulu));
              if (n < 1) {
                generation.voulus = generation.voulus.filter(voulu => voulu !== effectif);
                delete generation.classesVoulues?.[effectif];
              } else
                generation.classesVoulues = {
                  ...(generation.classesVoulues || {}),
                  [effectif]: Math.min(generation.n, n),
                };
              generation.voir = 6;
            }))
      );
      $("#structureVoirPlusBouton", zone)?.addEventListener("click", () =>
        this.reglerGen(generation => {
          generation.voir += 6;
        })
      );
      $("#seImpP", zone)?.addEventListener("click", () => this.imprimerPropos(scenario));
      zone.querySelectorAll("[data-use]").forEach(
        bouton =>
          (bouton.onclick = () => {
            const proposition = /** @type {ResultatDeStructure} */ (this._calc).liste[
                +(/** @type {string} */ (bouton.dataset.use))
              ],
              noms = nommer(proposition.classes),
              base = structuredClone(/** @type {Scenario} */ (this.courant()));
            const nouveauScenario = this.nouveau(
              `${base.nom} · proposition ${+(/** @type {string} */ (bouton.dataset.use)) + 1}`,
              {
                ...base,
                classes: proposition.classes.map((repartition, rangClasse) => ({
                  id: this.id(),
                  nom: noms[rangClasse],
                  enseignant: "",
                  repartition: repartition,
                })),
              }
            );
            this.vue = "classes";
            this.rendreTout();
            toast(`« ${nouveauScenario.nom} » créé : vous pouvez l'ajuster.`);
          })
      );
    },
    /* une proposition sur la page imprimée : ses classes et leurs effectifs */
    propositionImprimeeHtml(proposition, numero, seuil) {
      const noms = nommer(proposition.classes);
      return html`<div class="structurePropositionImpression">\
<h3>Proposition ${numero}<small>${coursAPlusieursNiveauxTexte(proposition)} \
· de ${proposition.min} à ${proposition.max}</small></h3>
          <table>${proposition.classes.map(
            (repartition, rangClasse) =>
              html`<tr><td>${noms[rangClasse]}</td><td>${
                Object.keys(repartition).length > 1
                  ? Object.entries(repartition)
                      .map(([cle, effectif]) => `${effectif} ${cle}`)
                      .join(" + ")
                  : ""
              }</td><td class="effectifDeClasse${proposition.totaux[rangClasse] > seuil ? " lourd" : ""}">${proposition.totaux[rangClasse]}</td></tr>`
          )}</table></div>`;
    },
    /** Prépare l'impression des propositions. */
    imprimerPropos(scenario) {
      const generation = generationDe(scenario),
        propositionsAffichees = this._calc?.liste.slice(0, generation.voir) || [],
        seuil = scenario.seuil || 26,
        pages = [];
      for (let i = 0; i < propositionsAffichees.length; i += 6) {
        const cartes = propositionsAffichees
          .slice(i, i + 6)
          .map((proposition, j) => this.propositionImprimeeHtml(proposition, i + j + 1, seuil));
        pages.push(
          A4.page(
            html`<div class="ficheA4EnTete"><h1>Structures possibles<small>${scenario.nom} · ${generation.n} classes · ${/** @type {ResultatDeStructure} */ (this._calc).T} élèves</small>\
</h1><div class="ficheA4PrenomDate">${dateTexte(maintenant())}</div></div>\
<div class="structurePropositionsGrille">${cartes}</div>`,
            "paysage"
          )
        );
      }
      A4.imprimer("Structures possibles", pages, {
        orient: "paysage",
        css:
          `.structurePropositionsGrille{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm;align-content:start}.structurePropositionImpression{border:1.2px ` +
          `solid ${COULEURS_PREPARER.trait};border-radius:3mm;padding:3mm 4mm;break-inside:avoid}
      .structurePropositionImpression h3{margin:0 0 2mm;font-size:13pt}.structurePropositionImpression h3 ` +
          `small{display:block;font-size:9.5pt;font-weight:400;color:${COULEURS_PREPARER.texteDiscret}}.structurePropositionImpression ` +
          `table{width:100%;border-collapse:collapse;font-size:11pt}.structurePropositionImpression ` +
          `td{padding:.8mm 1mm;border-top:.3mm solid ${COULEURS_PROPOSITIONS.separateur}}
      .structurePropositionImpression td.n{text-align:right;font-weight:700}.structurePropositionImpression td.lourd{color:${COULEURS_PREPARER.alerte}}`,
      });
    },
  })
);
