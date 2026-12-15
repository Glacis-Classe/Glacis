/* RITUEL FLASH MATHS : une série de nombres montrés un instant, chacun sous une représentation (dé, doigts, boîte,
   collection, lettres, droite graduée…), puis le corrigé ; réglages conseillés par niveau.
   Couche : fonctions (rituels/).
   Données : lit et écrit les réglages du Flash Maths (section « rituels » des préférences, par ritPrefs et ritRegler).
   Accroches : aucune.
   Pourquoi ainsi : ajoute ses membres à l'objet de l'onglet (Rituels.rendreFlash, Rituels.flash…) par declarerPartie,
     comme avant, quand il était écrit dans problemes.js : les autres modules et les scénarios les trouvent au même nom. */

import { $, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { dizaines, styleBoites } from "../tableaux/dizaines.js";
import { choix, REPS, ritPrefs, ritRegler } from "./rituels.js";
import { RitCommandes } from "./commandes.js";
import { nombreALaFrancaise, ritColonnes, ritCouleurLigne, ritNiveau } from "./rituels-multi-niveaux.js";
import { Rituels } from "./onglet-rituels.js";
import { RitSerie } from "./serie-de-cartes.js";
import { RitProgression } from "./progression.js";

/** Les représentations conseillées pour des nombres jusqu'à max : dé, doigts et collection jusqu'à 10 ; boîte, doigts
 *  et chiffre jusqu'à 20 ; au-delà, lettres, droite graduée et chiffre. @param {number} max */
function representationsConseillees(max) {
  if (max <= 10) return ["de", "doigts", "collection"];
  if (max <= 20) return ["boite", "doigts", "chiffre"];
  return ["lettres", "droite", "chiffre"];
}

/** Le réglage conseillé du Flash Maths par niveau : plage de nombres et représentations. */
const FLASH_CONSEIL = {
  GS: { min: 0, max: 10, representations: ["de", "doigts", "collection"] },
  CP: { min: 0, max: 20, representations: ["de", "doigts", "boite", "collection"] },
  CE1: { min: 20, max: 999, representations: ["lettres", "boite", "droite"] },
  CE2: { min: 100, max: 9999, representations: ["lettres", "droite"] },
  CM1: { min: 1000, max: 999999, representations: ["lettres"] },
  CM2: { min: 10000, max: 999999999, representations: ["lettres"] },
};

Rituels.declarerPartie({
  /** Règle l'état du flash en cours (sa phase…). @param {object} e */
  reglerFlash(e) {
    Object.assign(this.flash, e);
  },
  flash: { n: null, representation: null, phase: "vide", cartesMontrees: 0, minut: null, serie: [], rangCarte: -1 },
  /* ----- Flash Maths ----- */
  rendreFlash() {
    this.dessinerFlash();
    {
      /* niveaux au-delà du CP : grands nombres et réglage conseillé du niveau */
      const options = $("#ritOpts"),
        niveau = ritNiveau();
      options.querySelectorAll("#flashNombreMinimum,#flashNombreMaximum").forEach(i => (i.max = 999999999));
      options.insertAdjacentHTML(
        "beforeend",
        `<button class="btn" id="flCons" title="Plage de nombres et représentations adaptées au ${niveau}">Réglage conseillé ${niveau}</button>`
      );
      $("#flCons", options).onclick = () => {
        ritRegler(x => {
          x.flash = { ...x.flash, ...(FLASH_CONSEIL[niveau] || FLASH_CONSEIL.CP) };
        });
        this.rendre();
        toast(`Flash Maths réglé pour le ${niveau}.`);
      };
    }
    {
      /* réglage conseillé selon la période */ const bouton = $("#flCons");
      if (bouton) {
        bouton.textContent = `Conseillé · période ${RitProgression.periode()}`;
        bouton.onclick = () => {
          const contexte = RitProgression.contexte();
          ritRegler(
            prefs =>
              (prefs.flash = {
                ...prefs.flash,
                min: 0,
                max: contexte.max,
                representations: representationsConseillees(contexte.max),
              })
          );
          Rituels.rendre();
        };
      }
    }
  },
  /** Dessine le rituel Flash Maths : réglages et zone d'affichage des cartes. */
  dessinerFlash() {
    const prefs = ritPrefs(),
      flash = prefs.flash,
      options = $("#ritOpts"),
      zone = $("#ritZone");
    options.innerHTML = `<label>Nombres de <input type="number" id="flashNombreMinimum" aria-label="Plus petit nombre" value="${flash.min}" min="0" max="99" style="width:4rem"> à <input type="number" id="flashNombreMaximum" aria-label="Plus grand nombre" value="${flash.max}" min="1" max="100" style="width:4rem"></label>
      ${Object.entries(REPS)
        .map(
          ([cle, x]) =>
            `<label class="caseACocher"><input type="checkbox" data-r="${cle}" ${flash.representations.includes(cle) ? "checked" : ""}> ${esc(x.nom)}</label>`
        )
        .join("")}
      <label>Affichage <select id="flashDureeAffichage">${[
        [1, "1 s"],
        [2, "2 s"],
        [3, "3 s"],
        [5, "5 s"],
        [0, "sans limite"],
      ]
        .map(
          ([duree, libelle]) =>
            `<option value="${duree}" ${flash.duree === duree ? "selected" : ""}>${esc(libelle)}</option>`
        )
        .join("")}</select></label>`;
    /* une SÉRIE de 6 à 12 cartes numérotées, de la couleur de leur ligne sur le plan à plastifier ; à la fin, le corrigé
       (socle commun des rituels en cartes, RitSerie ; 15 novembre 2026) */
    const nombreCartes = this.nombreFlash();
    RitSerie.options("flash", {
      nom: "Cartes",
      titre: "Nombre de cartes de la série",
      valeurs: [6, 8, 10, 12],
      defaut: 8,
      minuteur: false,
    });
    if (this.flash.serie?.length && this.flash.serie.length !== nombreCartes && this.flash.phase !== "montre") {
      clearTimeout(this.flash.minut);
      this.flash = { ...this.flash, serie: [], rangCarte: -1, n: null, cartesMontrees: 0, phase: "vide" };
    }
    zone.innerHTML = `<div class="flash"><div class="flCarte" id="flCarte"></div>
      <div class="flBtns"><span class="small" id="flashCompteur"></span>${RitCommandes.html("oeil", "Montrer la réponse", { id: "flRep", etat: false, attrs: "disabled" })}${RitCommandes.html("suivant", "Carte suivante", { id: "flSuiv", texte: "Suivant", classe: "actionPrincipale" })}
        ${RitCommandes.html("grille", "Imprimer le plan à plastifier : une case numérotée par carte, pour écrire le nombre vu", { id: "flPlan" })}
        ${RitCommandes.html("correction", "Afficher le corrigé de la série : les nombres des cartes, dans les cases du plan", { id: "flCor" })}</div></div>`;
    $("#flPlan").onclick = () => RitSerie.plan({ titre: "Flash Maths", grille: nombreCartes });
    $("#flCor").onclick = () => this.finSerie();
    /** Lit les réglages du Flash Maths dans les champs et les enregistre. */
    const lire = () =>
      ritRegler(x => {
        x.flash.min = Math.max(0, +$("#flashNombreMinimum").value || 0);
        x.flash.max = Math.max(x.flash.min + 1, +$("#flashNombreMaximum").value || 10);
        x.flash.representations = [...options.querySelectorAll("[data-r]:checked")].map(
          caseCochee => caseCochee.dataset.r
        );
        if (!x.flash.representations.length) x.flash.representations = ["chiffre"];
        x.flash.duree = +$("#flashDureeAffichage").value;
      });
    options.querySelectorAll("input,select").forEach(i => (i.onchange = lire));
    $("#flSuiv").onclick = () => this.carte();
    $("#flRep").onclick = () => this.basculerReponse();
    this.afficherCarte();
  },
  nombreFlash() {
    const n = RitSerie.reglages("flash").n;
    return [6, 8, 10, 12].includes(n) ? n : 8;
  },
  /* la série : des nombres différents (tant que la plage le permet), chacun avec une représentation qui sait le montrer
     (la droite graduée arrondit les grands nombres à la dizaine ou à la centaine) */
  serieFlash() {
    const flash = ritPrefs().flash,
      nombreCartes = this.nombreFlash(),
      reponsesValides = flash.representations.filter(reponse => REPS[reponse]),
      out = [],
      vus = new Set();
    let ess = 0;
    while (out.length < nombreCartes && ess++ < nombreCartes * 40) {
      let n = flash.min + Math.floor(Math.random() * (flash.max - flash.min + 1));
      if (vus.has(n) && ess < nombreCartes * 30) continue;
      const possibles = reponsesValides.filter(
        reponsesValides => n <= REPS[reponsesValides].max && !(["doigts", "de"].includes(reponsesValides) && n === 0)
      );
      let reponse = possibles.length ? choix(possibles) : "chiffre";
      if (REPS[reponse]?.ok && !REPS[reponse].ok(n)) {
        const alt = reponsesValides.filter(
          reponsesValides =>
            n <= REPS[reponsesValides].max &&
            (!REPS[reponsesValides].ok || REPS[reponsesValides].ok(n)) &&
            !(["doigts", "de"].includes(reponsesValides) && n === 0)
        );
        if (reponse === "droite" && n >= 100) n = n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 100) * 100;
        else reponse = alt.length ? choix(alt) : "chiffre";
      }
      vus.add(n);
      out.push({ n, representation: reponse });
    }
    return out;
  },
  /* carte suivante de la série ; après la dernière, le corrigé ; puis une nouvelle série */
  carte() {
    const flash = ritPrefs().flash;
    clearTimeout(this.flash.minut);
    if (!this.flash.serie?.length || this.flash.phase === "fin")
      this.flash = { ...this.flash, serie: this.serieFlash(), rangCarte: -1 };
    const k = (this.flash.rangCarte ?? -1) + 1;
    if (k >= this.flash.serie.length) return this.finSerie();
    const carte = this.flash.serie[k];
    this.flash = {
      ...this.flash,
      rangCarte: k,
      n: carte.n,
      representation: carte.representation,
      phase: "montre",
      cartesMontrees: k + 1,
    };
    this.afficherCarte();
    if (flash.duree)
      this.flash.minut = setTimeout(() => {
        if (this.flash.phase === "montre") {
          this.flash.phase = "cache";
          this.afficherCarte();
        }
      }, flash.duree * 1000);
  },
  /** Affiche le corrigé de la série de cartes. */
  finSerie() {
    if (!this.flash.serie?.length) return toast("Lancez d'abord une série (Carte suivante).", "warn");
    clearTimeout(this.flash.minut);
    this.flash = { ...this.flash, phase: "fin", n: null };
    this.afficherCarte();
  },
  /** « Montrer la réponse » ou « Cacher la réponse » : le même œil. */
  basculerReponse() {
    if (this.flash.phase !== "reponse") return this.reponse();
    clearTimeout(this.flash.minut);
    this.flash.phase = "cache";
    this.afficherCarte();
  },
  /** Montre ou cache la réponse de la carte. */
  reponse() {
    if (this.flash.n == null) return;
    clearTimeout(this.flash.minut);
    this.flash.phase = "reponse";
    this.afficherCarte();
  },
  touche() {
    if (this.flash.phase === "montre" || this.flash.phase === "cache") this.reponse();
    else this.carte();
  },
  /** Le compteur de cartes, puis les boutons « Suivant » et « Réponse », selon la phase de la carte. */
  reglerCommandesFlash(phase, n, nombreCartes) {
    $("#flashCompteur").textContent = this.texteCompteurFlash(phase, nombreCartes);
    RitCommandes.regler($("#flSuiv"), "suivant", phase === "fin" ? "Nouvelle série" : "Carte suivante");
    RitCommandes.texte($("#flSuiv"), phase === "fin" ? "Nouvelle série" : "Suivant");
    // le bouton de réponse montre ou cache la réponse ; il est grisé tant qu'aucune carte n'est tirée
    const boutonRep = $("#flRep");
    if (boutonRep) {
      boutonRep.disabled = n == null;
      RitCommandes.regler(
        boutonRep,
        phase === "reponse" ? "oeilBarre" : "oeil",
        phase === "reponse" ? "Cacher la réponse" : "Montrer la réponse",
        phase === "reponse"
      );
    }
  },
  /** Le texte du compteur : « Série terminée », « Carte 3 / 10 », ou rien avant la première carte. */
  texteCompteurFlash(phase, nombreCartes) {
    if (phase === "fin") return "Série terminée";
    return this.flash.cartesMontrees ? `Carte ${this.flash.cartesMontrees} / ${nombreCartes}` : "";
  },
  /** Affiche la carte en cours : nombre, représentation et boutons. */
  afficherCarte() {
    const zoneCarte = $("#flCarte");
    if (!zoneCarte) return;
    // la phase de la carte (vide, montrée, cachée, réponse, fin) décide de tout l'affichage
    const { n, representation: reponse, phase } = this.flash,
      nombreCartes = this.flash.serie?.length || this.nombreFlash(),
      colonnes = ritColonnes(nombreCartes);
    this.reglerCommandesFlash(phase, n, nombreCartes);
    zoneCarte.classList.toggle("fin", phase === "fin");
    zoneCarte.classList.toggle("lignes", phase !== "vide" && phase !== "fin");
    // fin de série : le corrigé de toutes les cartes tirées
    if (phase === "fin") {
      RitSerie.corrige(
        { titre: "Flash Maths", grille: this.flash.serie.map(etape => nombreALaFrancaise(etape.n)) },
        zoneCarte,
        () => this.carte(),
        {
          bouton: "Nouvelle série",
          entete: "Série terminée · corrigé",
        }
      );
      return;
    }
    // avant la première carte : un message d'attente
    if (phase === "vide") {
      zoneCarte.style.removeProperty("--lg");
      zoneCarte.innerHTML = `<div class="flVide">Prêts ? Ardoises ou plans en main… (série de ${nombreCartes} cartes)</div>`;
      return;
    }
    zoneCarte.style.setProperty("--lg", ritCouleurLigne(this.flash.rangCarte ?? 0, colonnes));
    const numero = `<span class="flNum">${(this.flash.rangCarte ?? 0) + 1}</span>`;
    if (phase === "cache") {
      zoneCarte.innerHTML = `${numero}<div class="pointInterrogationCarte">?</div>`;
      return;
    }
    // le nombre est montré sous la forme choisie ; en phase « réponse », le nombre écrit s'ajoute
    const image =
      reponse === "boite"
        ? `<div class="flBoite" id="flBoite"></div>`
        : `<div class="flImg r-${reponse}">${REPS[reponse].html(n)}</div>`;
    zoneCarte.innerHTML =
      numero + (phase === "reponse" ? `<div class="flRep">${image}<div class="flNbr">${n}</div></div>` : image);
    if (reponse === "boite")
      dizaines(
        $("#flBoite"),
        Math.floor(n / 10),
        n % 10,
        { ...styleBoites(), total: false },
        { total: false, max: 150 }
      );
  },
});
