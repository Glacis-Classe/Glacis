/* ONGLET « PRÉPARER » (barre de droite) : Ma journée · Ma semaine · Emploi du temps
   · à côté de ces trois niveaux, « Fiches de préparation » (preparer/fiches-preparation.js)
   + APERÇU d'une journée préparée dans l'onglet Journée (rien n'est enregistré)
   Couche : fonctions (preparer/) ; registre des outils de Préparer (declarerOutil ; « Ma journée » par
     declarerJournee, preparer/ma-journee.js) ; emploie la journée (journee/deroule.js : Apercu, etatJournee,
     EcranJournee.oublierBilan), le calendrier (lundiDe) et les modèles d'écriture. Employé par la plupart des modules du
     dossier, l'accompagnement et le démarrage ; la journée l'ouvre par le socle (ouvrirVue, rendreVueActuelle : sa vue
     déclare rendre et ouvrir).
   Données : lit l'emploi du temps (Store « edt » : les jours) ; lit et écrit reglages/preferences.json, sections
     « preparerMasques » et « preparerBilanOuvert » (par Prefs).
   Accroches : écoute « edt:change » (redessin différé), « vue:quitter », « journee:rendu » (boutons de l'aperçu) et
     « preparer:ouvrir » (« Ouvrir dans Préparer », depuis la Journée de l'Accueil). Le démarrage demande aussi ce redessin
     différé quand un autre poste a changé les données (demarrage/demarrage.js : rafraichirLesEcrans).
   Pourquoi ainsi : Préparer ne connaît que ses outils (il ne dessine pas la grille horaire : elle l'emploierait aussi,
     une boucle de huit modules) ; le redessin attend qu'on ait fini d'écrire dans un champ, ou de glisser une activité
     (edt-grille-panneau-curseur.js), puis laisse l'écran où il avait défilé. */
import { lundiDe } from "../calendrier/calendrier.js";
import { AideBulles } from "../coeur/aide-bulles.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { modeRestreint } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { Lanceur } from "../coeur/lanceur.js";
import { toast } from "../coeur/messages.js";
import { ongletsDansLaBarre } from "../coeur/onglets.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { JOURS, maintenant, MOIS } from "../coeur/temps.js";
import { declarerVisite, placerVisite } from "../coeur/visites.js";
import { afficherVue, declarerVue, vue } from "../coeur/vues.js";
import { Apercu, EcranJournee, etatJournee } from "../journee/deroule.js";
import { prochainJourDeClasse } from "../journee/edt-modele.js";
import { bullesPreparer } from "./aide.js";
import { gesteDeSourisEnCours, redessinerSurPlace, saisieOuGesteEnCours } from "./edt-grille-panneau-curseur.js";
import { ModelesEcriture } from "./modeles-ecriture.js";

/** Un outil de Préparer : son rang parmi les sous-onglets, son nom, son icône, son aide et ce qu'il dessine (« Ma journée »
 *  reçoit en plus fermer, sous et ecran de preparer/ma-journee.js).
 *  @typedef {{rang: number, nom: string, icone: string, aide?: string, rendre?: (zone: ElementDePage, barre?: ElementDePage) => void | Promise<void>,
 *    fermer?: () => void, sous?: (avecFiches: boolean) => string,
 *    ecran?: (zone: ElementDePage, ecran: ElementDePage, avecFiches: boolean) => void | Promise<void>}} OutilDePreparer */

/** @typedef {import("../journee/deroule.js").EtatDeLaJournee} EtatDeLaJournee */

const ORDRE_J = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
/** L'écran Préparer : ses outils (Ma journée, modèles d'écriture, fiches à imprimer…), leur barre et l'aperçu d'une journée. */
const Preparer = {
  /** Le bilan du jour est-il déplié dans Préparer › Le jour ? Seul point d'écriture de la section « preparerBilanOuvert ».
   *  @param {boolean} ouvert */
  montrerBilan(ouvert) {
    Prefs.ecrire({ preparerBilanOuvert: ouvert });
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »).
   *  @param {Partial<{outil: string, onglet: string, date: Date, lundi: Date, sale: boolean}>} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Le jour et la semaine affichés sont oubliés : Préparer rouvrira sur le jour qu'il est (la classe de démonstration a
   *  changé de date). */
  oublierLeJour() {
    this.date = /** @type {Date} */ (/** @type {unknown} */ (null));
    this.lundi = this.date;
  },
  outil: "journee",
  onglet: "jour",
  date: /** @type {Date} */ (/** @type {unknown} */ (null)),
  lundi: /** @type {Date} */ (/** @type {unknown} */ (null)),
  lignes: null,
  sale: false,
  minuterie: /** @type {ReturnType<typeof setTimeout>|undefined} */ (undefined),
  _attente: false,
  /* les outils de préparation (chaque outil s'inscrit ici : nom, icône, aide, rendre(zone, barre)) */
  /* noms courts des outils, quand la barre de menus manque de place */
  /** @type {Object<string, string>} */
  COURTS: { journee: "Journée", ecriture: "Écriture", plan: "Plan", structure: "École" },
  /** Un outil de préparation se déclare (preparer/graphisme.js, cartes.js…  ; il n'écrit pas dans Preparer.OUTILS).
   *  @param {string} id @param {OutilDePreparer} defaut nom, icône, aide, rendre, et rang : sa place parmi les
   *  sous-onglets (10 Ma journée, 20 Modèles d'écriture…) */
  declarerOutil(id, defaut) {
    /* rangés par rang (10 Ma journée, 20 Modèles d'écriture, 30 Graphisme…) : esbuild exécute les modules
       dans l'ordre de leurs import, et l'ordre des sous-onglets ne doit pas dépendre de l'ordre de chargement */
    this.OUTILS = Object.fromEntries(
      /** @type {[string, OutilDePreparer][]} */ ([...Object.entries(this.OUTILS), [id, defaut]]).sort(
        (premier, bouton) => premier[1].rang - bouton[1].rang
      )
    );
  },
  /** « Ma journée » (preparer/ma-journee.js) donne à son outil ce que Préparer appelle (preparer.js ne dessine pas lui-même le jour, la semaine et l'emploi du temps).
   *  @param {{fermer: () => void, sous: (avecFiches: boolean) => string, ecran: (zone: ElementDePage, ecran: ElementDePage, avecFiches: boolean) => void | Promise<void>}} defaut
   *  fermer : en quittant l'outil ; sous : la ligne sous les outils ; ecran(zone, écran, fiches) : le dessin */
  declarerJournee(defaut) {
    Object.assign(this.OUTILS.journee, defaut);
  },
  /** @type {Object<string, OutilDePreparer>} */
  OUTILS: {
    journee: {
      rang: 10,
      nom: "Ma journée",
      icone: "cahierJ",
      aide: "Le jour, la semaine, l'emploi du temps et le cahier journal Word.",
    },
    ecriture: {
      rang: 20,
      nom: "Modèles d'écriture",
      icone: "crayon",
      aide: "Des modèles à imprimer, découper et coller dans les cahiers.",
      rendre: (/** @type {ElementDePage} */ zone) => ModelesEcriture.rendre(zone),
    },
  },
  /** Ouvre Préparer sur un outil ou un onglet de Ma journée (« jour », « semaine », « type », « fiches »), à une date. @param {string} [onglet] @param {Date} [date] */
  ouvrir(onglet, date) {
    if (onglet && this.OUTILS[onglet]) this.outil = onglet;
    else if (onglet) {
      this.outil = "journee";
      this.onglet = onglet;
    }
    if (date) {
      this.date = new Date(date);
      this.lundi = lundiDe(date);
    }
    afficherVue("prep");
  },
  /** La fenêtre « Outils affichés » : cocher les outils montrés dans Préparer. */
  async choisirOutils() {
    const masques = Prefs.lire().preparerMasques || [];
    const reponse = await Dialogue.ouvrir(
      html`<h3>Outils affichés</h3><p class="small">Cochez les outils à montrer dans Préparer. Un outil décoché reste disponible : il suffit de le recocher ici.</p>
      <div class="listeReglagesOutils">${Object.entries(this.OUTILS).map(
        ([cle, outil]) =>
          html`<label class="ligneOutil">\
<input type="checkbox" data-outil-masque="${cle}"${masques.includes(cle) ? "" : html` checked`}>\
<span class="texteReglageOutil"><b>${outil.nom}</b><span class="small">${outil.aide || ""}</span></span>\
</label>`
      )}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Appliquer</button></div>`,
      (/** @type {ElementDePage} */ date, /** @type {(valeur: string[]|null) => void} */ fermer) => {
        elementExige("[data-annuler]", date).onclick = () => fermer(null);
        elementExige("[data-ok]", date).onclick = () =>
          fermer(
            [.../** @type {NodeListOf<HTMLInputElement>} */ (date.querySelectorAll("[data-outil-masque]"))]
              .filter(caseCochee => !caseCochee.checked)
              .map(caseCochee => /** @type {string} */ (caseCochee.dataset.outilMasque))
          );
      }
    );
    if (!reponse) return;
    if (reponse.length >= Object.keys(this.OUTILS).length) return toast("Gardez au moins un outil affiché.", "warn");
    Prefs.ecrire({ preparerMasques: reponse });
    if (reponse.includes(this.outil) && (await this.quitterType()))
      this.outil = /** @type {string} */ (Object.keys(this.OUTILS).find(cle => !reponse.includes(cle)));
    this.rendre();
  },
  /** Le jour à montrer par défaut (aujourd'hui ou le prochain jour de classe). @returns {Date} */
  jourDefaut() {
    const auj = maintenant(),
      e = etatJournee();
    if (Apercu.date) return Apercu.date;
    return e.type === "cours" ? auj : prochainJourDeClasse(auj) || auj;
  },
  /** Redessine Préparer un peu plus tard, sans couper une saisie ni un geste de souris : la fin de l'un ou de l'autre
   *  rappelle cette fonction. Jamais derrière une fenêtre de dialogue : elle rend le curseur au champ d'où elle vient, qui
   *  n'existerait plus. */
  plusTard() {
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => {
      if ($(".fondDeDialogue")) return this.plusTard();
      const ecran = $("#vuePreparer");
      this._attente = !!ecran && saisieOuGesteEnCours(ecran);
      if (ecran && !this._attente) redessinerSurPlace(ecran, () => this.rendre());
    }, 60);
  },
  /** Les boutons des outils affichés, l'outil choisi compris même s'il est masqué. @returns {string[]} */
  boutonsDesOutils() {
    const masques = Prefs.lire().preparerMasques || [];
    return Object.entries(this.OUTILS)
      .filter(([cle]) => cle === this.outil || !masques.includes(cle))
      .map(
        ([cle, outil]) =>
          html`<button class="ongletSegmente${this.outil === cle ? " on" : ""}" data-outil-preparer="${cle}">${svg(outil.icone)}<span>${outil.nom}</span></button>`
      );
  },
  /** Redessine Préparer (l'outil choisi) ; sous un geste de souris commencé, une fois ce geste fini. */
  rendre() {
    clearTimeout(this.minuterie);
    const ecran = $("#vuePreparer");
    if (!ecran || ecran.classList.contains("hidden")) return;
    if (gesteDeSourisEnCours()) return this.plusTard();
    this._attente = false;
    /* un seul écran « Préparer » à la fois dans la page (mêmes identifiants que l'écran de fin de journée) */
    $("#vueJournee #apres")?.replaceChildren();
    /** @type {() => void} */ (/** @type {unknown} */ (EcranJournee.oublierBilan))(); // le bilan (apres-classe.js, inscrit dans journee/deroule.js) se redessinera en entier
    this.date = this.date || this.jourDefaut();
    this.lundi = this.lundi || lundiDe(this.date);
    const estJournee = this.outil === "journee",
      outilCourant = this.OUTILS[this.outil] || this.OUTILS.journee;
    const avecFiches = estJournee && this.onglet === "fiches"; // les fiches de préparation : à part des trois niveaux
    if (!estJournee) this.OUTILS.journee.fermer?.();
    const outils = this.boutonsDesOutils();
    ecran.innerHTML = html`<div class="barreDeVue"><nav class="ongletsSegmentes" id="preparerOutils">${outils}</nav><button class="rouageDeVue" id="preparerReglageOutils" \
title="Choisir les outils affichés">${svg("rouage")}</button><button class="rouageDeVue" id="preparerAide" title="Aide : une bulle par commande" aria-label="Aide" \
aria-pressed="false">${svg("aide")}</button></div>
      ${estJournee && html`<div class="preparerSousOnglets">${/** @type {(avecFiches: boolean) => string} */ (this.OUTILS.journee.sous)(avecFiches)}</div>`}
      <div class="preparerZone" id="preparerZoneDeTravail"></div>`;
    elementExige("#preparerReglageOutils", ecran).onclick = () => this.choisirOutils();
    elementExige("#preparerAide", ecran).onclick = () =>
      elementExige("#preparerAide").setAttribute(
        "aria-pressed",
        String(AideBulles.basculer(ecran, bullesPreparer(this.outil, this.onglet)))
      );
    if (!ecran.dataset.aide) {
      ecran.dataset.aide = "1";
      ecran.addEventListener("aide:retiree", () => $("#preparerAide")?.setAttribute("aria-pressed", "false"));
    }
    ecran.querySelectorAll("[data-outil-preparer]").forEach(
      bouton =>
        (bouton.onclick = async () => {
          if (!(await this.quitterType())) return;
          this.outil = /** @type {string} */ (bouton.dataset.outilPreparer);
          this.rendre();
        })
    );
    /* les outils vont dans la barre de menus, comme les onglets des Tableaux et des Rituels */
    {
      const bouton = /** @type {ElementDePage} */ ($(".barreDeVue", ecran));
      ongletsDansLaBarre("vuePreparer", /** @type {ElementDePage} */ ($("#preparerOutils", bouton)), {
        suite: /** @type {ElementDePage[]} */ ([$("#preparerReglageOutils", bouton), $("#preparerAide", bouton)]),
        courts: this.COURTS,
        cle: "outilPreparer",
      });
      bouton.remove();
    }
    const zone = /** @type {ElementDePage} */ ($("#preparerZoneDeTravail", ecran));
    if (!estJournee) return /** @type {(zone: ElementDePage) => void | Promise<void>} */ (outilCourant.rendre)(zone);
    return this.OUTILS.journee.ecran?.(zone, ecran, avecFiches);
  },
  /** ----- Emploi du temps (le cadre qui se répète), en grille horaire (edt-grille.js) ----- @returns {Promise<boolean>} */
  async quitterType() {
    return true;
  },
  /** Les jours de l'emploi du temps, dans l'ordre (lundi, mardi, jeudi, vendredi s'il est vide). @returns {string[]} */
  joursType() {
    const e = Store.get("edt"),
      jours = ORDRE_J.filter(j => e.jours?.[j]);
    return jours.length ? jours : ["lundi", "mardi", "jeudi", "vendredi"];
  },
};
/* on ne redessine pas sous les doigts : si l'on écrit encore dans l'onglet, ou si l'on y glisse une activité, on attend
   la sortie du champ ou la fin du geste */
for (const evenement of ["focusout", "pointerup", "pointercancel"])
  document.addEventListener(
    evenement,
    () =>
      setTimeout(() => {
        if (Preparer._attente && vue === "prep") Preparer.plusTard();
      }, 30),
    true
  );
/* l'emploi du temps ou un jour préparé a changé : Préparer se redessine un peu plus tard (sans couper une saisie) ;
   un geste qui redessine aussitôt (Preparer.rendre) annule ce rendu différé */
Crochets.sur("edt:change", () => {
  if (vue === "prep") Preparer.plusTard();
});
/* « Ouvrir dans Préparer », depuis une activité de la Journée : le jour de cette activité */
Crochets.sur("preparer:ouvrir", date => Preparer.ouvrir("jour", date));
/* quitter l'onglet avec une semaine type non enregistrée : on prévient */
Crochets.sur("vue:quitter", (/** @type {string} */ ancienneVue, /** @type {string} */ nomVue) => {
  if (ancienneVue !== "prep" || nomVue === "prep" || !Preparer.sale) return true;
  Preparer.quitterType().then((/** @type {boolean} */ accepte) => {
    if (accepte) afficherVue(nomVue, { force: true });
  });
  return false;
});

/* ---------------------------------------------------------------------
   APERÇU : la Journée affiche un autre jour, comme en classe.
   On avance, on recule ; rien n'est noté. Se ferme tout seul après 30 min.
   L'objet Apercu est dans journee/deroule.js ; ici, les boutons et les textes de la frise.
   --------------------------------------------------------------------- */
Crochets.sur("journee:rendu", () => {
  // l'écran de la journée passe en mode aperçu quand on regarde un autre jour
  const ecran = /** @type {ElementDePage} */ ($("#vueJournee")),
    e = /** @type {EtatDeLaJournee} */ (etatJournee()),
    apercuActif = !!e.apercu;
  ecran.classList.toggle("apercu", apercuActif);
  // les boutons de l'aperçu ne sont ajoutés qu'une fois à la frise (repérés par #boutonApercuJournee)
  const frise = $("#friseJournee .friseBas");
  if (frise && !$("#boutonApercuJournee", frise)) {
    const bouton = el(
      "button",
      {
        type: "button",
        class: "boutonPictogramme",
        id: "boutonApercuJournee",
        title: "Autre jour : voir une autre journée préparée, comme en classe (aperçu : rien n'est enregistré)",
        "aria-label": "Autre jour",
      },
      svg("calendrier")
    );
    bouton.onclick = () => Apercu.ouvrir(prochainJourDeClasse(maintenant()) || maintenant());
    frise.prepend(bouton);
    frise.append(
      el(
        "span",
        { class: "apercuJourBoutons" },
        html`<button class="btn" data-pas-apercu="-1" title="Jour de classe précédent">‹</button>\
<button class="btn" data-pas-apercu="1" title="Jour de classe suivant">›</button>\
<button class="btn actionPrincipale" data-pas-apercu="x">${svg("fermer")} Quitter l'aperçu</button>`
      )
    );
    // ‹ › changent de jour ; x ferme l'aperçu
    frise.querySelectorAll("[data-pas-apercu]").forEach(
      element =>
        (element.onclick = () => {
          const k = /** @type {string} */ (element.dataset.pasApercu);
          if (k === "x") Apercu.fermer();
          else Apercu.changerJour(+k);
        })
    );
  }
  // en aperçu seulement (pas en fin de journée) : le titre et les textes de la carte disent qu'on regarde un autre jour
  if (!apercuActif || ecran.classList.contains("modeApres")) return;
  const date = /** @type {Date} */ (/** @type {unknown} */ (Apercu.date)),
    planJour = e.plan,
    acts = planJour.filter(creneau => creneau.type !== "pause"),
    rang = acts.indexOf(planJour[e.i]) + 1;
  elementExige("#friseTitre").innerHTML =
    html`${svg("oeil", "iconeSvg iconeDansTexte")}Aperçu : <span>${JOURS[date.getDay()]} ${date.getDate() === 1 ? "1er" : date.getDate()} ${MOIS[date.getMonth()]}</span>`;
  elementExige("#nowEtiq").textContent =
    planJour[e.i].type === "pause" ? "Aperçu" : `Aperçu · activité ${rang} sur ${acts.length}`;
  elementExige("#nowHint").innerHTML =
    html`<span class="apercuJourEntete">Aperçu du ${JOURS[date.getDay()]} ${date.getDate() === 1 ? "1er" : date.getDate()} ${MOIS[date.getMonth()]} : la vraie journée n'est pas modifiée, rien n'est \
noté.</span>`;
});
/* remplacer le titre de la visite et ajouter la visite de l'onglet */
declarerVisite("preparer", {
  titre: "Préparer",
  icone: "cahierJ",
  si: () => !modeRestreint(),
  etapes: [
    {
      avant: () => afficherVue("journee"),
      cible: '#side [data-act="preparer"]',
      clic: true,
      titre: "L'onglet Préparer",
      texte:
        "Tout ce qui sert à préparer la classe est ici : les jours, la semaine, l'emploi du temps et des fiches à imprimer. L'Accueil, lui, sert à suivre la classe en direct.",
    },
    {
      avant: () => Preparer.ouvrir("journee"),
      cible: "#preparerOutils",
      titre: "Les outils de préparation",
      texte:
        "« Ma journée » prépare les jours de classe. " +
        "« Modèles d'écriture », « Graphisme », « Conjugaison », « Horloges », " +
        "« Cartes » et « Compteurs » fabriquent des fiches à imprimer. " +
        "« Plan de classe » place les élèves ; « Structure d'école » répartit les effectifs.",
    },
    {
      cible: "#preparerReglageOutils",
      titre: "Choisir ses outils",
      texte: "Le rouage, tout à droite, permet de cacher les outils dont on ne se sert pas.",
    },
    {
      avant: () => Preparer.ouvrir("jour"),
      cible: "#preparerOnglets",
      titre: "Trois niveaux",
      texte:
        "« Le jour » : ce que je prévois pour une date, et son bilan. « La semaine » : les jours côte à côte. « Emploi du temps » : le cadre qui se répète chaque semaine.",
    },
    {
      cible: "#preparerFiches",
      titre: "Les fiches de préparation",
      texte:
        "À côté des trois niveaux, « Fiches de préparation » garde une fiche par séance : " +
        "objectif, matériel, phases avec leur durée et la consigne des élèves, différenciation, bilan. " +
        "Liée à une activité, la fiche s'affiche dans « En ce moment », phase par phase, " +
        "et le bouton « Consignes » montre en grand la consigne de la phase en cours. Elle s'imprime ou s'enregistre en PDF.",
    },
    {
      cible: "@prep.liste",
      titre: "Écrire la séance du jour",
      texte:
        "Pour chaque activité : la séance dans « Séance du jour », le matériel dans « Matériel ». " +
        "C'est enregistré tout de suite, pour ce jour seulement. " +
        "Un clic ailleurs sur la carte ouvre son panneau, le même que dans l'emploi du temps : " +
        "titre, matière, horaires de ce jour ; on glisse l'heure pour déplacer l'activité.",
    },
    {
      cible: "#apresClasseVoir",
      titre: "Voir en classe",
      texte:
        "Montre cette journée sur l'Accueil, comme elle apparaîtra en classe, pour la vérifier. Rien n'est enregistré.",
    },
    {
      cible: "#preparerWord",
      titre: "Le cahier journal Word",
      texte:
        "« Cahier journal Word » crée le cahier journal de la semaine, déjà rempli, à compléter dans Word. " +
        "Si le dossier de la classe est relié, Glacis le relit tout seul ; « Importer un .docx » lit un cahier journal écrit ailleurs.",
    },
    {
      avant: () => Preparer.ouvrir("semaine"),
      cible: "#egSem",
      titre: "La semaine",
      texte:
        "Les jours de la semaine côte à côte, en grille horaire ; une activité déjà écrite porte ✓. " +
        "L'étiquette de chaque jour donne sa source : " +
        "« emploi du temps », « préparé dans Glacis » ou « lu dans un cahier journal Word ». " +
        "Un clic sur une activité ouvre le même panneau, où l'on écrit aussi la séance du jour.",
    },
    {
      avant: () => Preparer.ouvrir("type"),
      cible: "#egType",
      titre: "L'emploi du temps",
      texte:
        "Les horaires et activités qui reviennent chaque semaine, en grille. " +
        "On glisse une activité pour la déplacer, on tire son bord bas pour changer sa durée, " +
        "un clic ouvre son panneau (titre, matière, horaires, documents…). " +
        "Les jours pas encore préparés suivent ces changements (code demandé). " +
        "Au-dessus, les périodes particulières (piscine, sortie…) remplacent quelques activités, du… au…",
    },
    {
      avant: () => Preparer.ouvrir("ecriture"),
      cible: "#modelesEcritureFormulaire",
      titre: "Modèles d'écriture",
      texte:
        "Lignage Seyès, cursive CP (majuscules bâtons), une couleur par ligne (gris = à repasser), puis plusieurs modèles par page A4, prêts à découper.",
    },
    { avant: () => afficherVue("journee") },
  ],
});
placerVisite("preparer", "journee");

declarerVue("prep", {
  rendre: () => Preparer.rendre(),
  ouvrir: (/** @type {string} */ onglet, /** @type {Date} */ date) => Preparer.ouvrir(onglet, date),
});

Lanceur.declarerFonction({
  cle: "f:preparer",
  act: "preparer",
  nom: "Préparer",
  icone: "preparer",
  desc: "Les jours, la semaine, l'emploi du temps, les fiches et les outils de préparation",
  ouvrir: () => Preparer.ouvrir(),
  rang: 3,
  vueId: "prep",
});

export { Preparer };
