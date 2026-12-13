/* RITUEL DE PROBLÈMES (B.O. 2024 : au moins dix problèmes par semaine, dont des
   problèmes oraux à l'énoncé bref, réponse sur l'ardoise).
   Démarche en 4 phases : Comprendre · Modéliser (schéma en barres) · Calculer · Répondre.
   Énoncés générés : parties-tout, transformations, comparaison, multiplication
   et partage, deux étapes, monnaie. Les prénoms sont ceux de la classe.
   Couche : fonctions (rituels/) ; les profils de niveau du cours double par profils-niveaux.js (avant, ils étaient dans
     journee/cours-double.js).
   Données : lit et écrit les réglages des problèmes (prefs.rituels.problemes, par ritPrefs et ritRegler), le mot et la phrase du jour (ecrireJour : section « rituel » du fichier du jour) ; lit les prénoms de la classe (eleves, horsTirage).
   Accroches : écoute « appel:ecrit » et « profils:change » (redessine l'onglet) ; émet « rituels:rendu » après chaque rendu ; s'inscrit comme vue « rit ».
   Pourquoi ainsi : énoncés, données et dessins sont sortis dans problemes-enonces.js, problemes-donnees.js et problemes-dessins.js ; Rituels (Flash Maths, mot et phrase du jour, présents) y est resté : il n'a pas encore son fichier.
     Boucle admise : l'un des 15 modules de la boucle des rituels (cause : tous appellent Rituels.rendre).
     Piste : une boucle propre de 15 modules. */
import { Crochets } from "../coeur/crochets.js";
import { $, el, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Prefs } from "../coeur/preferences.js";
import { Dialogue } from "../coeur/dialogues.js";
import { afficherVue, declarerVue, vue } from "../coeur/vues.js";
import { PB_CATS, PB_NOMS_TYPES, PB_OBJETS } from "./problemes-donnees.js";
import { Ecriture } from "../coeur/ecriture-cursive.js";
import { AideBulles } from "../coeur/aide-bulles.js";
import { Panneaux } from "../coeur/panneaux.js";
import { absents, coursDouble, ecrireJour, eleves, horsTirage, jour, NIVEAUX } from "../eleves/eleves-et-appel.js";
import { COULEURS_NUM, Tableau } from "../tableaux/tableaux.js";
import { AspectBoites, dizaines, styleBoites } from "../tableaux/dizaines.js";
import { choix, PB_DEFAUT, pbPrefs, REPS, ritMasquer, ritPrefs, ritRegler } from "./rituels.js";
import { Profils } from "./profils-niveaux.js";
import { contexteEnonce, ENONCES } from "./problemes-enonces.js";
import { RitCommandes } from "./commandes.js";
import { bullesRituel } from "./aide.js";
import { ritImprimer, ritImprimerCartes, RitMemo } from "./garder-imprimer.js";
import { RitOrganisation } from "./organisation.js";
import { PbManip } from "./problemes-manipuler.js";
import { RitProblemes } from "./progression-problemes.js";
import { RitProgression } from "./progression.js";
import { RitLecture } from "./rituel-lecture.js";
import {
  DEFI_MOT,
  DEFI_PHRASE,
  FLASH_CONSEIL,
  nombreALaFrancaise,
  PALIERS,
  RIT_SEYES,
  RitCartes,
  RitChrono,
  ritColonnes,
  ritCouleurLigne,
  ritNiveau,
  ritPalier,
  RitSerie,
} from "./rituels-multi-niveaux.js";
import { RITUELS } from "./rituels-registre.js";

/** Le rituel de problèmes : fabrication d'un énoncé, schéma en barres, démarche en quatre phases (comprendre, modéliser, calculer, répondre), affichage. */
const Probleme = {
  /** Le dessin des problèmes est écrit dans rituels/problemes-dessins.js : il ajoute ses membres ici, sans en remplacer un. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`Probleme.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  problemeCourant: null,
  phase: 0,
  nombreTires: 0,
  prefs() {
    return pbPrefs();
  },
  /** Modifie les réglages des problèmes (sauvegardés avec ceux des rituels). */
  regler(modification) {
    ritRegler(prefs => {
      prefs.problemes = { ...PB_DEFAUT, ...(prefs.problemes || {}) };
      modification(prefs.problemes);
    });
  },
  /** Tire n prénoms au hasard : ceux de la classe (hors absents tirés) ou une liste de secours. */
  prenoms(n) {
    const classe = this.prefs().prenoms ? eleves().filter(eleve => !horsTirage().includes(eleve)) : [];
    const base = classe.length >= n ? classe : ["Tom", "Lila", "Sami", "Inès", "Noé", "Jade"];
    const melange = [...base].sort(() => Math.random() - 0.5);
    return melange.slice(0, n);
  },
  /* ---------- génération ---------- */
  /* un problème parmi les objectifs de la période (progression-problemes.js) */
  generer() {
    const ids = RitProgression.candidats("problemes");
    if (!ids.length) {
      this.problemeCourant = null;
      return;
    }
    this.problemeCourant = RitProblemes.tirer(choix(ids));
    this.phase = 0;
    this.aides = {};
    this.nombreTires++;
    RitMemo.poser("pb", RitProgression.scope("pb"), this.problemeCourant);
  },
  /* génération d'origine : un type (choisi ou au hasard) et une limite des nombres ; les énoncés sont écrits dans
     problemes-enonces.js, un par type */
  fabriquer(typeForce = null, maxForce = null) {
    const reglagesProbleme = this.prefs(),
      cats = reglagesProbleme.cats.filter(categorie => PB_CATS[categorie]);
    if (!cats.length) cats.push("pt");
    const types = cats.flatMap(categorie => PB_CATS[categorie].types);
    let type,
      ess = 0;
    if (typeForce && PB_NOMS_TYPES[typeForce]) type = typeForce;
    else
      do {
        type = choix(types);
      } while (type === this.problemeCourant?.typeProbleme && types.length > 1 && ess++ < 10);
    const maximum = Math.max(5, maxForce ?? reglagesProbleme.max),
      [prenomA, prenomB] = this.prenoms(2),
      objet = choix(PB_OBJETS);
    const probleme = (Object.hasOwn(ENONCES, type) ? ENONCES[type] : ENONCES.prixTotal)(
      contexteEnonce(prenomA, prenomB, objet, maximum)
    );
    if (!Object.hasOwn(ENONCES, type)) type = "prixTotal";
    this.problemeCourant = {
      ...probleme,
      pictogramme: probleme.pictogramme || (type.startsWith("prix") ? "€" : objet.pictogramme),
      typeProbleme: type,
      categorie: cats.find(categorie => PB_CATS[categorie].types.includes(type)),
    };
    this.phase = 0;
    this.nombreTires++;
  },
  /* ---------- affichage ---------- */
  rendre() {
    const progression = RitProgression,
      config = progression.config(),
      ids = progression.candidats("problemes");
    $("#ritOpts").innerHTML = progression.selectObjectif("problemes");
    progression.brancherObjectif("problemes");
    if (!ids.length) {
      progression.vide("problemes");
      return;
    }
    const cle = RitMemo.cle("pb");
    if (this.progressionCle !== cle || !this.problemeCourant) {
      this.progressionCle = cle;
      this.problemeCourant = RitMemo.prendre("pb", progression.scope("pb"), () => RitProblemes.tirer(choix(ids)));
      this.phase = 0;
      this.aides = {};
    }
    // la zone : la carte du problème, ses étapes, puis les commandes (imprimer, nouveau problème)
    $("#ritZone").innerHTML =
      '<div class="problemesEcran"><div class="pbCarte" id="pbCarte"></div><div class="pbBas"><div class="pbEtapes" id="pbEtapes"></div><span style="flex:1"></span><span id="pbGarder"></span>' +
      RitCommandes.imprimer("pbImprimer") +
      RitCommandes.html("de", "Nouveau problème", {
        id: "pbSuiv",
        texte: "Nouveau problème",
        classe: "actionPrincipale",
      }) +
      "</div></div>";
    $("#pbSuiv").onclick = () => {
      if (RitMemo.verrou("pb")) return;
      this.generer();
      this.afficher();
    };
    $("#pbGarder").innerHTML = RitMemo.boutons("pb");
    RitMemo.brancher($("#pbGarder"), "pb", () => Rituels.rendre());
    $("#pbSuiv").disabled = !!RitMemo.verrou("pb");
    $("#pbImprimer").onclick = () =>
      ritImprimerCartes({
        titre: "Problème · " + ritNiveau() + " · période " + config.periode,
        consigne: "Cherche, puis vérifie ta réponse.",
        cartes: [{ question: this.problemeCourant.texte, reponse: esc(this.problemeCourant.reponse) }],
      });
    this.afficher();
    progression.fiche("problemes");
  },
  /** Affiche le problème : énoncé, boutons d'aide (comprendre, schéma, manipuler, correction) et schéma éventuel. */
  afficher() {
    if (!$("#pbCarte") || !this.problemeCourant) return;
    const probleme = this.problemeCourant,
      aides = this.aides || {},
      config = RitProgression.config();
    /* « Illustrer » : une option des schémas (gardée d'un problème à l'autre), qui montre aussi la représentation ;
       « Manipuler » : les objets de l'illustration sur un tapis (rituels/problemes-manipuler.js), pour ce problème ;
       la correction complète le schéma (quantité cherchée écrite et, illustrée, dessinée), et le montre illustré */
    const ill = this.illustrable(probleme),
      illOn = ill && !!this.prefs().illustrer,
      man = ill && PbManip.groupes(probleme).length > 0;
    const etape = ([k, n], i) =>
      `<button class="btn${aides[k] ? " on" : ""}" data-phase-probleme="${i + 1}" data-aide="${k}" aria-pressed="${!!aides[k]}">${n}</button>`;
    $("#pbEtapes").innerHTML =
      etape(["comprendre", "Aide"], 0) +
      etape(["schema", "Représentation"], 1) +
      `<button class="btn${illOn && aides.schema ? " on" : ""}" id="pbIllu" aria-pressed="${illOn && !!aides.schema}"${ill ? "" : " disabled"} title="${ill ? "Dessiner les objets de l’énoncé dans les barres du schéma (les quantités connues)" : "Pas d’illustration pour ce problème"}">Illustrer</button>` +
      `<button class="btn${man && aides.manipuler ? " on" : ""}" id="pbManip" aria-pressed="${man && !!aides.manipuler}"${man ? "" : " disabled"} title="${man ? "Manipuler les objets de l’énoncé : déplacer, faire des paquets de 10, casser" : "Pas d’objets à manipuler pour ce problème"}">Manipuler</button>` +
      etape(["correction", "Correction"], 2);
    $("#pbEtapes")
      .querySelectorAll("[data-aide]")
      .forEach(
        bouton =>
          (bouton.onclick = () => {
            this.aides = { ...aides, [bouton.dataset.aide]: !aides[bouton.dataset.aide] };
            this.phase = +bouton.dataset.phaseProbleme;
            this.afficher();
          })
      );
    $("#pbIllu").onclick = () => {
      const voir = !(illOn && aides.schema);
      this.regler(prefs => (prefs.illustrer = voir));
      if (voir && !aides.schema) {
        this.aides = { ...aides, schema: true };
        this.phase = Math.max(this.phase, 2);
      }
      this.afficher();
    };
    $("#pbManip").onclick = () => {
      this.aides = { ...aides, manipuler: !aides.manipuler };
      this.afficher();
    };
    const calcs =
      probleme.calcSol ||
      probleme.calculs?.map(calcul => calcul.replaceAll("?", nombreALaFrancaise(probleme.resultat))) ||
      [];
    const voirSch = aides.schema || (aides.correction && illOn),
      sol = !!aides.correction;
    // l'énoncé est déjà du HTML : ses nombres sont en gras (rituels/problemes-enonces.js)
    const enonceHtml = probleme.texte;
    $("#pbCarte").innerHTML = `<div class="pbTxt">${enonceHtml}</div>
      ${aides.comprendre ? `<div class="pbAide">${esc(probleme.aide || "Raconte la situation. Quelles quantités connais-tu ? Quelle quantité cherches-tu ?")}</div>` : ""}
      ${voirSch ? `<div class="pbSchemas">${probleme.schemas?.length ? probleme.schemas.map(schema => this.schema(schema, illOn ? this.illu(probleme) : "", sol)).join("") : `<div class="rpRepresentation">${esc(probleme.representation || "Propose un dessin ou un schéma qui rend visibles les relations.")}</div>`}</div>` : ""}
      ${man && aides.manipuler ? '<div class="problemeManipulation" id="problemeManipulationZone"></div>' : ""}
      ${aides.correction ? `<div class="pbCalc">${calcs.map(calc => `<span>${esc(calc)}</span>`).join("<i>puis / ou</i>")}</div><div class="pbRep">${esc(probleme.reponse)}</div><div class="pbReg">${esc(probleme.verification || "Que représente le résultat ? Vérifie les calculs et conserve les unités.")}</div><p class="small">Une démarche possible ; d'autres procédures correctes peuvent être discutées.</p>` : ""}
      ${config.mode === "apprendre" ? '<p class="small">Cherchons ensemble. Les aides restent à dévoiler selon les besoins.</p>' : ""}
      ${ritPalier() === "expert" ? '<div class="rpAppui">Explique pourquoi ta réponse convient. Peux-tu vérifier autrement ?</div>' : ""}`;
    if (man && aides.manipuler) PbManip.monter($("#problemeManipulationZone"), probleme);
  },
  /** Passe à l'étape suivante du problème, ou à un nouveau problème après la correction. */
  suivant() {
    if (!this.problemeCourant) {
      this.generer();
    } else if (this.phase >= 3) {
      if (!RitMemo.verrou("pb")) this.generer();
    } else {
      this.phase++;
      const k = ["", "comprendre", "schema", "correction"][this.phase];
      this.aides = { ...this.aides, [k]: true };
    }
    this.afficher();
  },
  /** Revient à l'étape précédente du problème. */
  precedent() {
    if (this.phase > 0) {
      const k = ["", "comprendre", "schema", "correction"][this.phase];
      this.aides = { ...this.aides, [k]: false };
      this.phase--;
    }
    this.afficher();
  },
};

/** Le mot et la phrase du jour (rituel « Mot et phrase du jour », widgets de l'Accueil, séance reprise) : seul point
 *  d'écriture de la section « rituel » du fichier du jour. @param {{mot: string, phrase: string}} r */
function ecrireMotDuJour(rituel) {
  ecrireJour({ rituel });
}
/** L'onglet Rituels : choix et rendu du rituel affiché, Flash Maths, mot et phrase du jour, présents en nombres. */
const Rituels = {
  /** Règle l'état du flash en cours (sa phase…). @param {object} e */
  reglerFlash(e) {
    Object.assign(this.flash, e);
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  flash: { n: null, representation: null, phase: "vide", cartesMontrees: 0, minut: null, serie: [], rangCarte: -1 },
  ouvrir(onglet) {
    if (onglet) ritRegler(prefs => (prefs.onglet = onglet));
    afficherVue("rit");
  },
  /* L'onglet Rituels : registre (organisation), période et objectifs du niveau (progression), puis le dessin ;
     ensuite les contrôles de progression et l'accroche « rituels:rendu » (onglets, séances, commandes). */
  rendre(...suite) {
    RitOrganisation.migrer();
    RitProgression.appliquer();
    const resultat = this.dessiner(...suite);
    RitProgression.controles();
    Crochets.annoncer("rituels:rendu");
    return resultat;
  },
  /** Dessine l'onglet Rituels : barre d'onglets, niveau, puis le rituel choisi. */
  dessiner() {
    const conteneur = $("#vueRituels");
    if (!conteneur || conteneur.classList.contains("hidden")) return;
    // couper les minuteurs de cartes et de lecture avant de redessiner l'onglet
    clearInterval(RitCartes.minut);
    clearTimeout(RitLecture.minut);
    // si l'onglet mémorisé n'est plus affiché (masqué par l'enseignant), on prend le premier
    const liste = this.liste();
    if (!liste.some(rituel => rituel.id === ritPrefs().onglet)) ritRegler(x => (x.onglet = liste[0].id));
    const prefs = ritPrefs(),
      definition = this.def(),
      niveau = ritNiveau();
    // la barre : onglets, roue des rituels, niveau (ou profils en cours double), paliers de différenciation si le rituel en a
    conteneur.innerHTML = `<div class="tbBar"><div class="tbTabs">${liste.map(rituel => `<button class="btn${rituel.id === prefs.onglet ? " on" : ""}" data-o="${rituel.id}" title="${esc(rituel.desc)}">${esc(rituel.nom)}</button>`).join("")}
        <button class="btn tbGear" id="ritGear" title="Choisir les rituels affichés">${svg("rouage")}</button>
        <span class="ritNiv">${coursDouble() ? Profils.html() : `<label title="Niveau des élèves : les contenus des rituels s'adaptent">Niveau <select id="ritNivS">${NIVEAUX.map(niveauPropose => `<option${niveauPropose === niveau ? " selected" : ""}>${niveauPropose}</option>`).join("")}</select></label>`}
        ${definition?.paliers ? `<span class="boutonsSegmentes ritPal" title="Différenciation">${PALIERS.map(([cle, numero, libelle]) => `<button class="btn${ritPalier() === cle ? " on" : ""}" data-pal="${cle}" title="${esc(libelle)}">${numero}</button>`).join("")}</span>` : ""}</span></div>
        <button type="button" class="btnIc ritAide" id="ritAide" title="Aide : une bulle par commande" aria-label="Aide" aria-pressed="false">${svg("aide")}</button>
        <div class="tbOpts" id="ritOpts"></div></div><div class="ritZone" id="ritZone"></div>`;
    // le bouton d'aide affiche une bulle par commande
    const aide = $("#ritAide", conteneur);
    aide.onclick = () =>
      aide.setAttribute(
        "aria-pressed",
        String(AideBulles.basculer(conteneur, bullesRituel(ritPrefs().onglet, RitOrganisation.vueNombre())))
      );
    if (!conteneur.dataset.aide) {
      conteneur.dataset.aide = "1";
      conteneur.addEventListener("aide:retiree", () => $("#ritAide")?.setAttribute("aria-pressed", "false"));
    }
    // les clics : onglet, palier, roue, niveau
    conteneur.querySelectorAll("[data-o]").forEach(
      bouton =>
        (bouton.onclick = () => {
          ritRegler(x => (x.onglet = bouton.dataset.o));
          this.rendre();
        })
    );
    conteneur.querySelectorAll("[data-pal]").forEach(
      bouton =>
        (bouton.onclick = () => {
          ritRegler(x => (x.palier = bouton.dataset.pal));
          this.rendre();
        })
    );
    $("#ritGear", conteneur).onclick = () => this.choisir();
    $("#ritNivS", conteneur)?.addEventListener("change", evenement => this.changerNiveau(evenement.target.value));
    Profils.brancher(conteneur.querySelector(".ritNiv"));
    // enfin le rituel choisi dessine sa propre zone
    definition?.rendre();
  },
  def() {
    return RITUELS.find(rituel => rituel.id === ritPrefs().onglet);
  },
  /** Transmet une touche du clavier (suivant ou précédent) au rituel affiché ; dit s'il l'a prise. */
  toucheOnglet(avancer) {
    const definition = this.def();
    if (!definition?.touche) return false;
    definition.touche(avancer);
    return true;
  },
  /** Les rituels visibles : tous sauf ceux que l'enseignant a masqués (au moins « problèmes »). */
  liste() {
    const masques = Prefs.lire().rituelsMasques || [];
    const liste = RITUELS.filter(
      rituel =>
        (!rituel.disponible || rituel.disponible()) &&
        (rituel.id === "flash" ? RitOrganisation.flashVisible() : !masques.includes(rituel.id))
    );
    return liste.length ? liste : RITUELS.filter(rituel => rituel.id === "pb");
  },
  /** Ouvre la fenêtre où l'enseignant choisit les rituels affichés. */
  async choisir() {
    const visibles = this.liste().map(rituel => rituel.id),
      niveau = ritNiveau();
    const choix = await Dialogue.ouvrir(
      `<h3>Rituels affichés</h3><p class="small">Calcul et fluence sont réunis. Explorer un nombre propose les cartes et la fleur. Les activités de date s'ouvrent depuis la date, en haut de l'écran.</p>
      <div class="outRL">${RITUELS.filter(rituel => !rituel.disponible || rituel.disponible())
        .map(
          rituel =>
            `<label class="ligneOutil"><input type="checkbox" data-rituel-visible="${rituel.id}"${visibles.includes(rituel.id) ? " checked" : ""}><span class="outRT"><b>${esc(rituel.nom)}</b><span class="small">${esc(rituel.id === "flash" ? `Visible pour le ${niveau} : surtout utile en GS/CP, à activer ailleurs pour un objectif précis.` : rituel.desc)}</span></span></label>`
        )
        .join("")}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Appliquer</button></div>`,
      (boite, fermer) => {
        $("[data-annuler]", boite).onclick = () => fermer(null);
        $("[data-ok]", boite).onclick = () => {
          const ids = [...boite.querySelectorAll("[data-rituel-visible]:checked")].map(
            caseCochee => caseCochee.dataset.rituelVisible
          );
          if (!ids.length) {
            toast("Gardez au moins un rituel affiché.", "warn");
            return;
          }
          fermer(ids);
        };
      }
    );
    if (!choix) return;
    ritMasquer(
      RITUELS.filter(
        rituel =>
          rituel.id !== "flash" &&
          (rituel.disponible && !rituel.disponible()
            ? (Prefs.lire().rituelsMasques || []).includes(rituel.id)
            : !choix.includes(rituel.id))
      ).map(rituel => rituel.id)
    );
    ritRegler(prefs => (prefs.flashNiveaux = { ...(prefs.flashNiveaux || {}), [niveau]: choix.includes("flash") }));
    this.rendre();
  },
  /* les réglages et les séries suivent le niveau, même en cours double ou triple */
  changerNiveau(n) {
    if (!NIVEAUX.includes(n) || n === ritNiveau()) return;
    RitProgression.sauvegarder();
    RitProgression.retablir({ actif: null });
    ritRegler(prefs => (prefs.niveau = n));
    RitProgression.appliquer();
    this.rendre();
  },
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
                representations:
                  contexte.max <= 10
                    ? ["de", "doigts", "collection"]
                    : contexte.max <= 20
                      ? ["boite", "doigts", "chiffre"]
                      : ["lettres", "droite", "chiffre"],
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
  /** Affiche la carte en cours : nombre, représentation et boutons. */
  afficherCarte() {
    const zoneCarte = $("#flCarte");
    if (!zoneCarte) return;
    // la phase de la carte (vide, montrée, cachée, réponse, fin) décide de tout l'affichage
    const { n, representation: reponse, phase } = this.flash,
      nombreCartes = this.flash.serie?.length || this.nombreFlash(),
      colonnes = ritColonnes(nombreCartes);
    $("#flashCompteur").textContent =
      phase === "fin"
        ? "Série terminée"
        : this.flash.cartesMontrees
          ? `Carte ${this.flash.cartesMontrees} / ${nombreCartes}`
          : "";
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
  /* ----- Les présents ----- */
  cache: false,
  /** Dessine le rituel « Les présents » : nombre d'élèves présents en dizaines et unités. */
  rendrePresents() {
    const options = $("#ritOpts"),
      zone = $("#ritZone");
    const n = eleves().length - absents().length,
      nombreAbsents = absents().length;
    options.innerHTML = `<button class="btn${this.cache ? " on" : ""}" id="prCache">${this.cache ? "Montrer le nombre" : "Cacher le nombre (on compte d'abord)"}</button>
      <button class="btn" id="presentationAspectBoites">Aspect des boîtes…</button>`;
    const nombreDizaines = Math.floor(n / 10),
      nombreUnites = n % 10,
      couleurs = COULEURS_NUM[Tableau.prefs().couleursNum] || COULEURS_NUM.classique;
    zone.innerHTML = `<div class="presentationNombreJour"><div class="presT">Aujourd'hui, nous sommes <b class="${this.cache ? "masque" : ""}">${this.cache ? "?" : n}</b>.</div>
      <div class="presB" id="presentationBoites"></div>
      <div class="presD${this.cache ? " masque" : ""}"><div class="tableNumeration petit"><div class="enTeteNumeration"><div style="background:${couleurs.d}">dizaines</div><div style="background:${couleurs.u}">unités</div></div>
        <div class="ligneNumeration"><div class="celluleNombre" style="color:${couleurs.d}">${nombreDizaines}</div><div class="celluleNombre" style="color:${couleurs.u}">${nombreUnites}</div></div></div>
        <div class="presE">${n} = ${nombreDizaines * 10} + ${nombreUnites}<br><span>${nombreDizaines} dizaine${nombreDizaines > 1 ? "s" : ""} et ${nombreUnites} unité${nombreUnites > 1 ? "s" : ""}</span>${nombreAbsents ? `<br><small>${nombreAbsents} absent${nombreAbsents > 1 ? "s" : ""}</small>` : ""}</div></div></div>`;
    dizaines(
      $("#presentationBoites"),
      Math.floor(n / 10),
      n % 10,
      { ...styleBoites(), total: false },
      { total: false, max: 90 }
    );
    $("#prCache").onclick = () => {
      this.cache = !this.cache;
      this.rendre();
    };
    $("#presentationAspectBoites").onclick = () => AspectBoites.ouvrir(() => this.rendre());
    $("#presentationAspectBoites").textContent = "Représentation…";
  },
  /* ----- Mot et phrase du jour ----- */
  couleursSeyes() {
    return RitSerie.brut("mot").couleurs !== false;
  },
  tempsCopie() {
    const secondes = +RitSerie.brut("mot").copie;
    return [60, 120, 180, 300].includes(secondes) ? secondes : 120;
  },
  /** Dessine le rituel « Mot et phrase du jour » : champs, réglages et zone d'écriture. */
  rendreMot() {
    const prefs = ritPrefs(),
      options = $("#ritOpts"),
      zone = $("#ritZone");
    const rituelJour = jour().rituel || {};
    options.innerHTML = `<label>Mot <input type="text" id="motDuJourChamp" value="${esc(rituelJour.mot || "")}" style="width:12rem"></label>
      <label>Phrase <input type="text" id="phraseDuJourChamp" value="${esc(rituelJour.phrase || "")}" style="width:26rem"></label>
      <label class="caseACocher"><input type="checkbox" id="motVerifier" ${prefs.verifier ? "checked" : ""}> vérifier</label>
      <button class="btn" id="mtSons">Sons étudiés…</button>
      <label class="caseACocher" title="Couleurs claires de la réglure : ciel pour les lettres qui montent, herbe pour les petites lettres, terre pour celles qui descendent"><input type="checkbox" id="mtCoul" ${Rituels.couleursSeyes() ? "checked" : ""}> ciel, herbe, terre</label>
      <label title="Temps laissé pour copier le mot et la phrase">Copie <select id="motTempsCopie">${[60, 120, 180, 300].map(secondes => `<option value="${secondes}"${secondes === Rituels.tempsCopie() ? " selected" : ""}>${secondes / 60} min</option>`).join("")}</select></label>
      <button class="btn" id="mtCopie" title="Lancer le minuteur de copie">${svg("chrono", "iconeSvg iconeDansTexte")}<span>Copier</span></button>
      ${RitCommandes.html("grille", "Imprimer le plan à plastifier : des bandes Seyès agrandies, pour copier au feutre", { id: "mtPlan" })}`;
    zone.innerHTML = `<div class="mots"><div id="motChronometreZone"></div><div class="motBloc" id="motMot"></div><div class="motBloc" id="motPhraseBloc"></div></div>`;
    /* socle commun des rituels (15 novembre 2026) : réglure aux couleurs ciel, herbe, terre, minuteur de copie, plan */
    $("#mtCoul").onchange = evenement => {
      RitSerie.regler("mot", reglageMot => {
        reglageMot.couleurs = evenement.target.checked;
      });
      this.afficherMots();
    };
    $("#motTempsCopie").onchange = evenement =>
      RitSerie.regler("mot", reglageMot => {
        reglageMot.copie = +evenement.target.value;
      });
    $("#mtCopie").onclick = () =>
      RitChrono.monter($("#motChronometreZone"), this.tempsCopie(), { fin: "Stop ! Crayons posés." });
    $("#mtPlan").onclick = () =>
      ritImprimer(
        RitSerie.planSeyes(
          "Mot et phrase du jour",
          [
            ["Mot du jour", 1],
            ["Phrase du jour", 2],
          ],
          this.couleursSeyes()
        )
      );
    const enreg = () => {
      ecrireMotDuJour({ mot: $("#motDuJourChamp").value.trim(), phrase: $("#phraseDuJourChamp").value.trim() });
      this.afficherMots();
    };
    $("#motDuJourChamp").onchange = enreg;
    $("#phraseDuJourChamp").onchange = enreg;
    $("#motDuJourChamp").onkeydown = $("#phraseDuJourChamp").onkeydown = evenement => {
      if (evenement.key === "Enter") enreg();
    };
    $("#motVerifier").onchange = evenement => {
      ritRegler(x => (x.verifier = evenement.target.checked));
      this.afficherMots();
    };
    $("#mtSons").onclick = () => SonsEtudies.ouvrir();
    this.afficherMots();
  },
  /** Affiche le mot et la phrase du jour avec leur défi du niveau. */
  async afficherMots() {
    await this.ecrireMots();
    const niveau = ritNiveau();
    [
      ["#motMot", DEFI_MOT],
      ["#motPhraseBloc", DEFI_PHRASE],
    ].forEach(([id, defi]) => {
      const zoneMot = $(id);
      if (zoneMot && !zoneMot.querySelector(".motVide"))
        zoneMot.append(
          el("div", { class: "motDefi" }, `<span class="pastilleNiveau">${niveau}</span> ${esc(defi[niveau] || "")}`)
        );
    });
  },
  /** Écrit le mot et la phrase du jour en cursive sur la réglure Seyès. */
  async ecrireMots() {
    const rituelJour = jour().rituel || {},
      prefs = ritPrefs();
    try {
      await document.fonts.load("40px Marelle");
    } catch {}
    /** Écrit un texte en cursive dans la zone indiquée, ou un message s'il n'y en a pas. */
    const bloc = (id, texte, titre, interligne) => {
      const zoneMot = $(id);
      if (!zoneMot) return;
      if (!texte) {
        zoneMot.innerHTML = `<div class="motVide">${esc(titre)} : écrivez-le en haut.</div>`;
        return;
      }
      zoneMot.innerHTML = `<div class="motTitre">${esc(titre)}</div><div class="motTexteDroit">${esc(texte)}</div><div class="motTexteCursive"></div>${prefs.verifier ? `<div class="motAnalyse">${analyseHtml(texte)}</div>` : ""}`;
      $(".motTexteCursive", zoneMot).append(cursiveSeyes(texte, zoneMot.clientWidth - 30, interligne));
    };
    bloc("#motMot", rituelJour.mot, "Mot du jour", 26);
    bloc("#motPhraseBloc", rituelJour.phrase, "Phrase du jour", 15);
  },
};

/* ---------- cursive Marelle sur lignes Seyès ----------
   Marelle est dessinée sur la réglure Seyès : hauteur des « petites lettres » = 1 interligne (0,48 em),
   l, b, f montent de 3 interlignes, p, g descendent de 2. */
/** Un texte en cursive sur la réglure Seyès, mis à la taille de la largeur donnée.
 * @param {string} texte
 * @param {number} largeur
 * @param {number} I hauteur d'un interligne
 * @param {object} [couleurs] couleurs de la réglure
 * @returns {string} le SVG
 */
function cursiveSeyes(texte, largeur, interligne, couleurs = Rituels.couleursSeyes()) {
  const mesure = (texte, taille) => Ecriture.largeur(texte, taille, taille * 0.48);
  let taille = interligne / 0.48;
  const mots = texte.split(/\s+/);
  const lignes = [];
  /* le mot du jour tient sur une ligne : on réduit si besoin */
  if (mots.length === 1) {
    while (mesure(texte, taille) > largeur - 2 * interligne && interligne > 8) {
      interligne -= 1;
      taille = interligne / 0.48;
    }
    lignes.push(texte);
  } else {
    let cour = "";
    for (const mot of mots) {
      const texte = cour ? cour + " " + mot : mot;
      if (mesure(texte, taille) > largeur - 2 * interligne && cour) {
        lignes.push(cour);
        cour = mot;
      } else cour = texte;
    }
    if (cour) lignes.push(cour);
  }
  const pas = 8 * interligne,
    hauteur = 5 * interligne + (lignes.length - 1) * pas + 3 * interligne;
  let dessin = `<svg class="seyes" width="${largeur}" height="${hauteur}" viewBox="0 0 ${largeur} ${hauteur}">`;
  /* réglure aux couleurs claires (réglage du Mot du jour) : ciel au-dessus des petites lettres, herbe pour les petites
     lettres, terre sous la ligne d'écriture (RIT_SEYES) */
  if (couleurs)
    lignes.forEach((_, indice) => {
      const base = 4 * interligne + indice * pas;
      dessin += `<rect x="0" y="${base - 3 * interligne}" width="${largeur}" height="${2 * interligne}" fill="${RIT_SEYES.ciel}"/><rect x="0" y="${base - interligne}" width="${largeur}" height="${interligne}" fill="${RIT_SEYES.herbe}"/><rect x="0" y="${base}" width="${largeur}" height="${2 * interligne}" fill="${RIT_SEYES.terre}"/>`;
    });
  for (let y = interligne; y <= hauteur; y += interligne) {
    const fort = Math.round(y / interligne) % 4 === 0;
    dessin += `<line x1="0" x2="${largeur}" y1="${y}" y2="${y}" stroke="${fort ? "rgba(60,100,200,.6)" : "rgba(60,100,200,.22)"}" stroke-width="${fort ? 1.6 : 1}"/>`;
  }
  for (let x = 4 * interligne; x < largeur; x += 4 * interligne)
    dessin += `<line x1="${x}" x2="${x}" y1="0" y2="${hauteur}" stroke="rgba(60,100,200,.14)" stroke-width="1"/>`;
  dessin += `<line x1="${2 * interligne}" x2="${2 * interligne}" y1="0" y2="${hauteur}" stroke="rgba(214,69,80,.55)" stroke-width="1.6"/>`;
  lignes.forEach((ligne, indice) => {
    dessin += Ecriture.svg(ligne, 2.6 * interligne, 4 * interligne + indice * pas, taille, interligne);
  });
  return el("div", { class: "cadreSeyesCursive" }, dessin + "</svg>");
}

/* ---------- vérification « décodable » (indicative) ---------- */
const GRAPHEMES = {
  Voyelles: ["a", "i", "y", "o", "u", "e", "é", "è"],
  Consonnes: ["l", "f", "ch", "s", "m", "r", "n", "v", "j", "z", "p", "t", "c", "b", "d", "g"],
  "Sons complexes": [
    "ou",
    "on",
    "om",
    "oi",
    "an",
    "en",
    "em",
    "am",
    "in",
    "im",
    "ain",
    "ein",
    "oin",
    "eu",
    "œu",
    "au",
    "eau",
    "er",
    "ez",
    "ai",
    "ei",
    "ê",
  ],
  "Plus tard": ["qu", "gu", "gn", "ph", "ill", "x", "k", "w", "h", "ç", "c (= s)", "g (= j)", "ien", "un"],
};
const TOUS_GR = Object.values(GRAPHEMES)
  .flat()
  .filter(graphe => !graphe.includes("("))
  .sort((premier, autre) => autre.length - premier.length);
const VOY = "aeiouyéèêàâîïôûùœ";
/** Découpe un mot en sons (graphèmes) ; indique les lettres muettes. */
function decouper(mot) {
  const motMin = mot.toLowerCase().replace(/’/g, "'");
  const out = [];
  let i = 0;
  while (i < motMin.length) {
    const reste = motMin.slice(i),
      suivant = decalage => motMin[i + decalage] || "";
    if (!/[a-zà-ÿœç]/.test(motMin[i])) {
      i++;
      continue;
    }
    /* lettres muettes en fin de mot */
    const fin = i === motMin.length - 1;
    if (fin && motMin[i] === "e" && motMin.length > 2) {
      out.push({ graphie: "e", muet: true });
      i++;
      continue;
    }
    if (fin && "stdxpz".includes(motMin[i]) && motMin.length > 2 && !/(ez)$/.test(motMin)) {
      out.push({ graphie: motMin[i], muet: true });
      i++;
      continue;
    }
    if ((motMin[i] === "c" || motMin[i] === "g") && "eiyéèê".includes(suivant(1))) {
      out.push({ graphie: motMin[i] === "c" ? "c (= s)" : "g (= j)" });
      i++;
      continue;
    }
    if (motMin[i] === "h" && (i === 0 || !"cp".includes(motMin[i - 1]))) {
      out.push({ graphie: "h" });
      i++;
      continue;
    }
    let trouve = null;
    for (const graphe of TOUS_GR) {
      if (!reste.startsWith(graphe)) continue;
      const apres = motMin[i + graphe.length] || "";
      if (
        /^(an|am|en|em|in|im|on|om|ain|ein|oin|un|ien)$/.test(graphe) &&
        (VOY.includes(apres) || apres === graphe.slice(-1))
      )
        continue; // a-m-i, bo-nn-e
      if ((graphe === "er" || graphe === "ez") && i + graphe.length !== motMin.length) continue; // « er », « ez » = é en fin de mot
      trouve = graphe;
      break;
    }
    if (trouve) {
      out.push({ graphie: trouve });
      i += trouve.length;
      continue;
    }
    const base = { à: "a", â: "a", î: "i", ï: "i", ô: "o", û: "u", ù: "u", ë: "e" }[motMin[i]];
    if (base) {
      out.push({ graphie: base });
      i++;
      continue;
    }
    if (motMin[i] === motMin[i + 1] && /[bcdfglmnprstz]/.test(motMin[i])) {
      out.push({ graphie: motMin[i], double: true });
      i += 2;
      continue;
    }
    out.push({ graphie: motMin[i] });
    i++;
  }
  return out;
}
/** Le texte découpé en graphèmes colorés : sons étudiés, mots outils, lettres muettes (vérification « décodable », indicative).
 * @param {string} texte
 * @returns {string} le HTML coloré
 */
function analyseHtml(texte) {
  const prefs = ritPrefs(),
    vus = new Set(prefs.sonsVus),
    outils = new Set(
      prefs.motsOutils
        .toLowerCase()
        .split(/[,;\n]+/)
        .map(mot => mot.trim())
        .filter(Boolean)
    );
  const manque = new Map();
  const html = texte
    .split(/(\s+)/)
    .map(tok => {
      if (!tok.trim()) return " ";
      const motNu = tok.toLowerCase().replace(/[.,!?;:«»"()]/g, "");
      if (!motNu) return esc(tok);
      if (outils.has(motNu)) return `<span class="problemeMotOutil" title="mot outil">${esc(tok)}</span>`;
      const parts = motNu.split("'");
      let decodable = true;
      parts.forEach((morceau, indice) => {
        if (outils.has(morceau + (indice < parts.length - 1 ? "'" : ""))) return;
        decouper(morceau).forEach(partie => {
          if (!partie.muet && !vus.has(partie.graphie)) {
            decodable = false;
            if (!manque.has(partie.graphie)) manque.set(partie.graphie, motNu);
          }
        });
      });
      return `<span class="${decodable ? "motDecodable" : "motNonDecodable"}">${esc(tok)}</span>`;
    })
    .join("");
  const resume = manque.size
    ? `À vérifier : ${[...manque].map(([graphe, exemple]) => `<b>${esc(graphe)}</b> (${esc(exemple)})`).join(", ")}`
    : "Tout semble décodable avec les sons étudiés.";
  return `<span class="anTxt">${html}</span><span class="anRes">${resume} <i>· vérification indicative</i></span>`;
}
const SonsEtudies = {
  /** Ouvre ou ferme la fenêtre « Sons étudiés et mots outils ». */
  ouvrir() {
    Panneaux.basculer("sons", { titre: "Sons étudiés et mots outils", icone: "livre", largeur: 46, h: 40 }, panneau => {
      this.corps = panneau;
      this.rendre();
    });
  },
  /** Dessine la fenêtre des sons : les sons étudiés, cochés au fur et à mesure, et les mots outils. */
  rendre() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const prefs = ritPrefs(),
      vus = new Set(prefs.sonsVus);
    corps.innerHTML = `<div class="sonsEtudiesContenu">${Object.entries(GRAPHEMES)
      .map(
        ([titre, graphes]) =>
          `<h4>${esc(titre)}</h4><div class="sonsL">${graphes.map(graphe => `<button class="tag${vus.has(graphe) ? " vu" : ""}" data-g="${esc(graphe)}">${esc(graphe)}</button>`).join("")}</div>`
      )
      .join("")}
      <h4>Mots outils (séparés par des virgules)</h4><textarea id="sonsMotsOutils" rows="3">${esc(prefs.motsOutils)}</textarea>
      <p class="small">Cochez au fur et à mesure les sons étudiés en classe : le mot et la phrase du jour sont vérifiés à partir de cette liste.</p></div>`;
    corps.querySelectorAll("[data-g]").forEach(
      element =>
        (element.onclick = () => {
          ritRegler(reglageSons => {
            const sonsVus = new Set(reglageSons.sonsVus);
            sonsVus.has(element.dataset.g) ? sonsVus.delete(element.dataset.g) : sonsVus.add(element.dataset.g);
            reglageSons.sonsVus = [...sonsVus];
          });
          this.rendre();
          if (vue === "rit") Rituels.afficherMots();
        })
    );
    $("#sonsMotsOutils", corps).onchange = evenement => {
      ritRegler(reglageSons => (reglageSons.motsOutils = evenement.target.value));
      if (vue === "rit") Rituels.afficherMots();
    };
  },
};

/* l'appel du jour change (eleves/appel.js) : l'onglet « présents » se redessine s'il est ouvert */
Crochets.sur("appel:ecrit", () => {
  if (vue === "rit" && ritPrefs().onglet === "presents") Rituels.rendre();
});
/* le cours double change de niveau (journee/cours-double.js) : les rituels se redessinent s'ils sont ouverts */
Crochets.sur("profils:change", () => {
  if (vue === "rit") Rituels.rendre();
});

declarerVue("rit", {
  rendre: () => Rituels.rendre(),
  quitter: () => clearTimeout(Rituels.flash.minut),
  encre: () => "rit|" + (ritPrefs().onglet || ""), // chaque rituel a son encre (tableaux/surcouche.js)
  /* la ligne des réglages, repliable (coeur/onglets.js) */
  reglages: {
    replies: () => !!ritPrefs().optionsRepliees,
    basculer: () => ritRegler(prefs => (prefs.optionsRepliees = !prefs.optionsRepliees)),
    niveau: () => ritNiveau(),
  },
});

export { Probleme, ecrireMotDuJour, Rituels, cursiveSeyes, analyseHtml };
