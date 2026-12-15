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
   Accroches : écoute « edt:change » (redessin différé), « vue:quitter » et « journee:rendu » (boutons de l'aperçu).
   Pourquoi ainsi : Préparer ne connaît que ses outils (il ne dessine pas la grille horaire : elle l'emploierait aussi,
     une boucle de huit modules) ; le redessin attend qu'on ait fini d'écrire dans un champ. */
import { modeRestreint } from "../coeur/edition.js";
import { Crochets } from "../coeur/crochets.js";
import { declarerVisite, placerVisite } from "../coeur/visites.js";
import { $, el, esc } from "../coeur/page.js";
import { JOURS, maintenant, MOIS } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Store } from "../coeur/stockage.js";
import { Prefs } from "../coeur/preferences.js";
import { Dialogue } from "../coeur/dialogues.js";
import { afficherVue, declarerVue, vue } from "../coeur/vues.js";
import { ModelesEcriture } from "./modeles-ecriture.js";
import { Lanceur } from "../coeur/lanceur.js";
import { ongletsDansLaBarre } from "../coeur/onglets.js";
import { AideBulles } from "../coeur/aide-bulles.js";
import { lundiDe } from "../calendrier/calendrier.js";
import { prochainJourDeClasse } from "../journee/edt-modele.js";
import { Apercu, EcranJournee, etatJournee } from "../journee/deroule.js";
import { bullesPreparer } from "./aide.js";

const ORDRE_J = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
/** L'écran Préparer : ses outils (Ma journée, modèles d'écriture, fiches à imprimer…), leur barre et l'aperçu d'une journée. */
const Preparer = {
  /** Le bilan du jour est-il déplié dans Préparer › Le jour ? Seul point d'écriture de la section « preparerBilanOuvert ».
   *  @param {boolean} on */
  montrerBilan(ouvert) {
    Prefs.ecrire({ preparerBilanOuvert: ouvert });
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  outil: "journee",
  onglet: "jour",
  date: null,
  lundi: null,
  lignes: null,
  sale: false,
  /* les outils de préparation (chaque outil s'inscrit ici : nom, icône, aide, rendre(zone, barre)) */
  /* noms courts des outils, quand la barre de menus manque de place */
  COURTS: { journee: "Journée", ecriture: "Écriture", plan: "Plan", structure: "École" },
  /** Un outil de préparation se déclare (preparer/graphisme.js, cartes.js…  ; il n'écrit pas dans Preparer.OUTILS).
   *  @param {string} id @param {object} def nom, icône, aide, rendre, et rang : sa place parmi les
   *  sous-onglets (10 Ma journée, 20 Modèles d'écriture…) */
  declarerOutil(id, defaut) {
    /* rangés par rang (10 Ma journée, 20 Modèles d'écriture, 30 Graphisme…) : esbuild exécute les modules
       dans l'ordre de leurs import, et l'ordre des sous-onglets ne doit pas dépendre de l'ordre de chargement */
    this.OUTILS = Object.fromEntries(
      [...Object.entries(this.OUTILS), [id, defaut]].sort((premier, bouton) => premier[1].rang - bouton[1].rang)
    );
  },
  /** « Ma journée » (preparer/ma-journee.js) donne à son outil ce que Préparer appelle (preparer.js ne dessine pas lui-même le jour, la semaine et l'emploi du temps).
   *  @param {{fermer: function(): void, sous: function(boolean): string, ecran: function(HTMLElement, HTMLElement, boolean): *}} def
   *  fermer : en quittant l'outil ; sous : la ligne sous les outils ; ecran(zone, écran, fiches) : le dessin */
  declarerJournee(defaut) {
    Object.assign(this.OUTILS.journee, defaut);
  },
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
      rendre: zone => ModelesEcriture.rendre(zone),
    },
  },
  /** Ouvre Préparer sur un outil ou un onglet de Ma journée (« jour », « semaine », « type », « fiches »), à une date. @param {string} [onglet] @param {Date} [d] */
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
      `<h3>Outils affichés</h3><p class="small">Cochez les outils à montrer dans Préparer. Un outil décoché reste disponible : il suffit de le recocher ici.</p>
      <div class="outRL">${Object.entries(this.OUTILS)
        .map(
          ([cle, outil]) =>
            `<label class="ligneOutil">` +
            `<input type="checkbox" data-outil-masque="${cle}"${masques.includes(cle) ? "" : " checked"}>` +
            `<span class="outRT"><b>${esc(outil.nom)}</b><span class="small">${esc(outil.aide || "")}</span></span>` +
            `</label>`
        )
        .join("")}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Appliquer</button></div>`,
      (date, fermer) => {
        $("[data-annuler]", date).onclick = () => fermer(null);
        $("[data-ok]", date).onclick = () =>
          fermer(
            [...date.querySelectorAll("[data-outil-masque]")]
              .filter(caseCochee => !caseCochee.checked)
              .map(caseCochee => caseCochee.dataset.outilMasque)
          );
      }
    );
    if (!reponse) return;
    if (reponse.length >= Object.keys(this.OUTILS).length) return toast("Gardez au moins un outil affiché.", "warn");
    Prefs.ecrire({ preparerMasques: reponse });
    if (reponse.includes(this.outil) && (await this.quitterType()))
      this.outil = Object.keys(this.OUTILS).find(cle => !reponse.includes(cle));
    this.rendre();
  },
  /** Le jour à montrer par défaut (aujourd'hui ou le prochain jour de classe). */
  jourDefaut() {
    const auj = maintenant(),
      e = etatJournee();
    if (Apercu.date) return Apercu.date;
    return e.type === "cours" ? auj : prochainJourDeClasse(auj) || auj;
  },
  /** Redessine Préparer un peu plus tard, sans couper une saisie en cours. */
  plusTard() {
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => {
      const actif = document.activeElement,
        ecran = $("#vuePreparer");
      if (ecran && ecran.contains(actif) && /INPUT|TEXTAREA|SELECT/.test(actif.tagName)) {
        this._attente = true;
        return;
      }
      this._attente = false;
      this.rendre();
    }, 60);
  },
  /** Redessine Préparer (l'outil choisi). */
  rendre() {
    clearTimeout(this.minuterie);
    const ecran = $("#vuePreparer");
    if (!ecran || ecran.classList.contains("hidden")) return;
    this._attente = false;
    /* un seul écran « Préparer » à la fois dans la page (mêmes identifiants que l'écran de fin de journée) */
    $("#vJournee #apres")?.replaceChildren();
    EcranJournee.oublierBilan(); // le bilan (apres-classe.js, inscrit dans journee/deroule.js) se redessinera en entier
    this.date = this.date || this.jourDefaut();
    this.lundi = this.lundi || lundiDe(this.date);
    const estJournee = this.outil === "journee",
      outilCourant = this.OUTILS[this.outil] || this.OUTILS.journee;
    const avecFiches = estJournee && this.onglet === "fiches"; // les fiches de préparation : à part des trois niveaux
    if (!estJournee) this.OUTILS.journee.fermer?.();
    const masq = Prefs.lire().preparerMasques || [],
      vis = Object.entries(this.OUTILS).filter(([cle]) => cle === this.outil || !masq.includes(cle));
    const outilsHtml = vis
      .map(
        ([cle, outil]) =>
          `<button class="ppOut${this.outil === cle ? " on" : ""}" data-outil-preparer="${cle}">` +
          `${svg(outil.icone)}<span>${esc(outil.nom)}</span></button>`
      )
      .join("");
    ecran.innerHTML =
      `<div class="ppBar"><nav class="ppOuts" id="ppOutils">${outilsHtml}</nav>` +
      `<button class="ppGear" id="ppGear" title="Choisir les outils affichés">${svg("rouage")}</button>` +
      `<button class="ppGear" id="ppAide" title="Aide : une bulle par commande" aria-label="Aide" aria-pressed="false">${svg("aide")}</button></div>
      ${estJournee ? `<div class="ppSous">${this.OUTILS.journee.sous(avecFiches)}</div>` : ""}
      <div class="ppZone" id="ppZone"></div>`;
    $("#ppGear", ecran).onclick = () => this.choisirOutils();
    $("#ppAide", ecran).onclick = () =>
      $("#ppAide").setAttribute(
        "aria-pressed",
        String(AideBulles.basculer(ecran, bullesPreparer(this.outil, this.onglet)))
      );
    if (!ecran.dataset.aide) {
      ecran.dataset.aide = "1";
      ecran.addEventListener("aide:retiree", () => $("#ppAide")?.setAttribute("aria-pressed", "false"));
    }
    ecran.querySelectorAll("[data-outil-preparer]").forEach(
      bouton =>
        (bouton.onclick = async () => {
          if (!(await this.quitterType())) return;
          this.outil = bouton.dataset.outilPreparer;
          this.rendre();
        })
    );
    /* les outils vont dans la barre de menus, comme les onglets des Tableaux et des Rituels */
    {
      const bouton = $(".ppBar", ecran);
      ongletsDansLaBarre("vuePreparer", $("#ppOutils", bouton), {
        suite: [$("#ppGear", bouton), $("#ppAide", bouton)],
        courts: this.COURTS,
        cle: "outilPreparer",
      });
      bouton.remove();
    }
    const zone = $("#ppZone", ecran);
    if (!estJournee) return outilCourant.rendre(zone);
    return this.OUTILS.journee.ecran?.(zone, ecran, avecFiches);
  },
  /** ----- Emploi du temps (le cadre qui se répète), en grille horaire (edt-grille.js) ----- */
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
/* on ne redessine pas sous les doigts : si l'on écrit encore dans l'onglet, on attend qu'on en sorte */
document.addEventListener("focusout", () =>
  setTimeout(() => {
    if (Preparer._attente && vue === "prep") Preparer.plusTard();
  }, 30)
);
/* l'emploi du temps ou un jour préparé a changé : Préparer se redessine un peu plus tard (sans couper une saisie) ;
   un geste qui redessine aussitôt (Preparer.rendre) annule ce rendu différé */
Crochets.sur("edt:change", () => {
  if (vue === "prep") Preparer.plusTard();
});
/* quitter l'onglet avec une semaine type non enregistrée : on prévient */
Crochets.sur("vue:quitter", (ancienneVue, nomVue) => {
  if (ancienneVue !== "prep" || nomVue === "prep" || !Preparer.sale) return true;
  Preparer.quitterType().then(accepte => {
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
  const ecran = $("#vJournee"),
    e = etatJournee(),
    apercuActif = !!e.apercu;
  ecran.classList.toggle("apercu", apercuActif);
  // les boutons de l'aperçu ne sont ajoutés qu'une fois à la frise (repérés par #btnApx)
  const frise = $("#friseJournee .friseB");
  if (frise && !$("#btnApx", frise)) {
    const bouton = el(
      "button",
      {
        class: "btn",
        id: "btnApx",
        title: "Voir une autre journée préparée, comme en classe (aperçu : rien n'est enregistré)",
      },
      `${svg("calendrier")}<span>Autre jour</span>`
    );
    bouton.onclick = () => Apercu.ouvrir(prochainJourDeClasse(maintenant()) || maintenant());
    frise.prepend(bouton);
    frise.append(
      el(
        "span",
        { class: "apercuJourBoutons" },
        `<button class="btn" data-pas-apercu="-1" title="Jour de classe précédent">‹</button>` +
          `<button class="btn" data-pas-apercu="1" title="Jour de classe suivant">›</button>` +
          `<button class="btn actionPrincipale" data-pas-apercu="x">${svg("fermer")} Quitter l'aperçu</button>`
      )
    );
    // ‹ › changent de jour ; x ferme l'aperçu
    frise.querySelectorAll("[data-pas-apercu]").forEach(
      element =>
        (element.onclick = () => {
          const k = element.dataset.pasApercu;
          if (k === "x") Apercu.fermer();
          else Apercu.changerJour(+k);
        })
    );
  }
  // en aperçu seulement (pas en fin de journée) : le titre et les textes de la carte disent qu'on regarde un autre jour
  if (!apercuActif || ecran.classList.contains("modeApres")) return;
  const date = Apercu.date,
    planJour = e.sl,
    acts = planJour.filter(creneau => creneau.type !== "pause"),
    rang = acts.indexOf(planJour[e.i]) + 1;
  $("#friseTitre").innerHTML =
    `👁 Aperçu : <span>${JOURS[date.getDay()]} ${date.getDate() === 1 ? "1er" : date.getDate()} ${MOIS[date.getMonth()]}</span>`;
  $("#nowEtiq").textContent =
    planJour[e.i].type === "pause" ? "Aperçu" : `Aperçu · activité ${rang} sur ${acts.length}`;
  $("#nowHint").innerHTML =
    `<span class="apercuJourEntete">Aperçu de ${esc(JOURS[date.getDay()])} ${date.getDate()} ${MOIS[date.getMonth()]} : la vraie journée n'est pas modifiée, rien n'est noté.</span>`;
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
      cible: "#ppOutils",
      titre: "Les outils de préparation",
      texte:
        "« Ma journée » prépare les jours de classe. " +
        "« Modèles d'écriture », « Graphisme », « Conjugaison », « Horloges », " +
        "« Cartes » et « Compteurs » fabriquent des fiches à imprimer. " +
        "« Plan de classe » place les élèves ; « Structure d'école » répartit les effectifs.",
    },
    {
      cible: "#ppGear",
      titre: "Choisir ses outils",
      texte: "Le rouage, tout à droite, permet de cacher les outils dont on ne se sert pas.",
    },
    {
      avant: () => Preparer.ouvrir("jour"),
      cible: "#ppTabs",
      titre: "Trois niveaux",
      texte:
        "« Le jour » : ce que je prévois pour une date, et son bilan. « La semaine » : les jours côte à côte. « Emploi du temps » : le cadre qui se répète chaque semaine.",
    },
    {
      cible: "#ppFiches",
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
      cible: "#apVoir",
      titre: "Voir en classe",
      texte:
        "Montre cette journée sur l'Accueil, comme elle apparaîtra en classe, pour la vérifier. Rien n'est enregistré.",
    },
    {
      cible: "#ppWord",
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
      cible: "#meForm",
      titre: "Modèles d'écriture",
      texte:
        "Lignage Seyès, cursive CP (majuscules bâtons), une couleur par ligne (gris = à repasser), puis plusieurs modèles par page A4, prêts à découper.",
    },
    { avant: () => afficherVue("journee") },
  ],
});
placerVisite("preparer", "journee");

declarerVue("prep", { rendre: () => Preparer.rendre(), ouvrir: (onglet, date) => Preparer.ouvrir(onglet, date) });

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
