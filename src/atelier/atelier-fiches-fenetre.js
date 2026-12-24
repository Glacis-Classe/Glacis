/* Atelier, fenêtre des fiches : ouvrir la fenêtre « Fiches » et agir sur ses cartes (ouvrir, copier la banque, ajouter à la
   suite, dupliquer, supprimer, ranger).
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier.js et coeur/ (dialogues, page).
   Données : écrit la donnée « atelier » par Atelier.ecrireFiches (atelier-fiches.js) quand une carte change.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; Atelier.ouvrirFiches est appelée par la barre de l'écran.
   Pourquoi ainsi : la banque ne change jamais : on en ouvre une copie ; une suppression demande deux clics. */

import { Atelier } from "./atelier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { $, elementExige, html } from "../coeur/page.js";

/** L'état de la fenêtre des fiches : l'onglet montré et la fermeture de la fenêtre (une fonction sans effet jusqu'à l'ouverture, qui la remplace).
 *  @typedef {{ onglet: string, fermer: (valeur: null) => void }} EtatDesFiches */

const PARTIE_DE_LA_FENETRE_DES_FICHES = {
  /** Ouvre la fenêtre des fiches (les miennes ou la banque). @returns {(valeur: null) => void} */
  ouvrirFiches(onglet = "miennes") {
    Atelier.FL.niveau ||= Atelier.niveauDeDepart();
    Atelier.FL.fmt ||= Atelier.doc.format;
    /** @type {EtatDesFiches} */
    const etat = { onglet, fermer: () => {} };
    Dialogue.ouvrir(
      html`<div class="atelierFichesEntete"><h3>Fiches</h3><span class="boutonsSegmentes">\
<button type="button" class="btn" data-onglet-fiches="miennes">Mes fiches</button>\
<button type="button" class="btn" data-onglet-fiches="banque">Banque</button></span>
        <input type="search" class="atelierRecherche" id="atelierRechercheChamp" placeholder="Chercher…" aria-label="Chercher une fiche" value="${Atelier.FL.recherche}"></div>
      <div class="atelierFichesFiltres" id="atelierFichesFiltres"></div><div class="atelierFichesBanque" id="atelierFichesListe"></div><p class="atelierAide" id="atelierFichesAide"></p>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Fermer</button></div>`,
      (/** @type {HTMLElement} */ dialogue, /** @type {(valeur: null) => void} */ fermer) => {
        dialogue.classList.add("atelierFichesFenetre");
        etat.fermer = fermer;
        Atelier.rendreFiches(etat);
        const champDeRecherche = /** @type {HTMLInputElement} */ ($("#atelierRechercheChamp", dialogue));
        champDeRecherche.oninput = () => {
          Atelier.FL.recherche = champDeRecherche.value;
          Atelier.rendreFiches(etat, false);
        };
        champDeRecherche.onkeydown = evenement => {
          if (evenement.key !== "Escape") evenement.stopPropagation();
        };
        dialogue.addEventListener("click", (/** @type {MouseEvent} */ evenement) =>
          Atelier.cliquerFiches(evenement, dialogue, etat)
        );
        dialogue.addEventListener("change", (/** @type {Event} */ evenement) => Atelier.changerFiches(evenement, etat));
        dialogue.addEventListener("keydown", (/** @type {KeyboardEvent} */ evenement) => {
          if (/** @type {HTMLElement} */ (evenement.target).matches("input") && evenement.key !== "Escape")
            evenement.stopPropagation();
        });
      }
    );
    return etat.fermer;
  },
  /** Redessine la fenêtre des fiches. */
  rendreFiches(/** @type {EtatDesFiches} */ etat, tout = true) {
    const dialogue = $(".fenetreDialogue.atelierFichesFenetre");
    if (!dialogue) return;
    if (tout) {
      Atelier.tousLes("[data-onglet-fiches]", dialogue).forEach((/** @type {HTMLElement} */ bouton) =>
        bouton.classList.toggle("on", bouton.dataset.ongletFiches === etat.onglet)
      );
      elementExige("[data-onglet-fiches=miennes]", dialogue).textContent =
        "Mes fiches" + (Atelier.fiches().length ? " · " + Atelier.fiches().length : "");
      elementExige("#atelierFichesFiltres", dialogue).innerHTML = html`${Atelier.filtresFiches(etat.onglet)}`;
      elementExige("#atelierFichesAide", dialogue).textContent =
        etat.onglet === "banque"
          ? "Chaque thème existe en A5 (court, à coller dans le cahier) et en A4 (plus d'exercices). La banque ne change" +
            " pas : vous en ouvrez une copie, à modifier puis à enregistrer dans « Mes fiches » ; elle garde son rangement."
          : "Vos fiches sont gardées dans le dossier de la classe (« atelier »). Le nom se change en le touchant ; le" +
            " niveau et le domaine rangent la fiche (aussi dans les réglages de la fiche, quand rien n'est choisi).";
    }
    elementExige("#atelierFichesListe", dialogue).innerHTML = html`${Atelier.listeFiches(etat.onglet)}`;
  },
  /* une fiche de Mes fiches modifiée depuis sa carte (nom, rangement) : la fiche affichée suit si c'est elle */
  changerFiche(/** @type {number} */ i, /** @type {(fiche: import('./atelier.js').FicheAtelier) => void} */ fonction) {
    /** @type {import('./atelier.js').FicheAtelier[]} */
    const copie = structuredClone(Atelier.fiches()),
      x = copie[i];
    if (!x) return;
    fonction(x);
    Atelier.ecrireFiches(copie);
    if (x.id === Atelier.doc.id) {
      const modifiee = Atelier.sale();
      Object.assign(Atelier.doc, { nom: x.nom, niveau: x.niveau, domaine: x.domaine, sous: x.sous });
      if (!modifiee) Atelier.enr = Atelier.signature();
      Atelier.dessiner();
    }
  },
  /* un clic dans la fenêtre des fiches : onglets et filtres, puis l'action d'un bouton de carte */
  /** @returns {Promise<void>} */
  async cliquerFiches(
    /** @type {Event} */ evenement,
    /** @type {HTMLElement} */ dialogue,
    /** @type {EtatDesFiches} */ etat
  ) {
    const bouton = /** @type {?HTMLElement} */ (/** @type {HTMLElement} */ (evenement.target).closest("button"));
    if (!bouton || !dialogue.contains(bouton)) return;
    const donnees = bouton.dataset;
    if (donnees.annuler !== undefined) return etat.fermer(null);
    if (donnees.ongletFiches) {
      etat.onglet = donnees.ongletFiches;
      return Atelier.rendreFiches(etat);
    }
    if (donnees.niveauBanque) {
      Atelier.FL.niveau = donnees.niveauBanque;
      return Atelier.rendreFiches(etat);
    }
    if (donnees.domaineBanque) {
      Atelier.FL.dom = donnees.domaineBanque;
      return Atelier.rendreFiches(etat);
    }
    if (donnees.formatBanque) {
      Atelier.FL.fmt = donnees.formatBanque;
      return Atelier.rendreFiches(etat);
    }
    if (donnees.niveauMesFiches !== undefined) {
      Atelier.FL.mNiv = donnees.niveauMesFiches;
      return Atelier.rendreFiches(etat);
    }
    if (donnees.domaineMesFiches !== undefined) {
      Atelier.FL.mDom = donnees.domaineMesFiches;
      return Atelier.rendreFiches(etat);
    }
    return Atelier.actionFiche(donnees, bouton, etat);
  },
  /* un bouton d'une carte : nouvelle fiche, ouvrir, copie de la banque, ajouter des pages, dupliquer, supprimer */
  /** @returns {Promise<void>} */
  async actionFiche(
    /** @type {DOMStringMap} */ donnees,
    /** @type {HTMLElement} */ bouton,
    /** @type {EtatDesFiches} */ etat
  ) {
    // fiche vierge : on propose d'abord d'enregistrer la fiche en cours
    if (donnees.neuve) {
      etat.fermer(null);
      if (await Atelier.avantDeQuitter())
        Atelier.charger({
          id: null,
          nom: "Nouvelle fiche",
          format: donnees.neuve,
          grille: Atelier.doc.grille,
          niveau: Atelier.niveauDeDepart(),
          pages: [{ elements: [] }],
        });
      return;
    }
    // ouvre une fiche de « Mes fiches »
    if (donnees.ouvrirFiche) {
      const fiche = Atelier.fiches()[+donnees.ouvrirFiche];
      etat.fermer(null);
      if (await Atelier.avantDeQuitter()) Atelier.charger(fiche);
      return;
    }
    // ouvre une copie d'un modèle de la banque : ses pages se fabriquent à ce moment (x.fabriquer())
    if (donnees.ouvrirCopie) {
      const x = Atelier.banque()[+donnees.ouvrirCopie];
      etat.fermer(null);
      if (await Atelier.avantDeQuitter())
        Atelier.charger({
          id: null,
          nom: x.titre,
          format: x.fmt,
          grille: Atelier.doc.grille,
          niveau: x.niveau,
          domaine: x.domaine,
          sous: x.sous,
          note: x.note,
          pages: x.fabriquer(),
        });
      return;
    }
    // ajoute les pages du modèle à la suite de la fiche en cours, sans la remplacer
    if (donnees.ajouterFiche) {
      const x = Atelier.banque()[+donnees.ajouterFiche];
      Atelier.pageCourante = Atelier.doc.pages.length;
      Atelier.doc.pages.push(...x.fabriquer());
      Atelier.elementChoisi = null;
      etat.fermer(null);
      Atelier.dessiner();
      return;
    }
    // duplique une fiche enregistrée : nouvel identifiant, nom « (copie) », rangée juste après l'originale
    if (donnees.dupliquerFiche) {
      Atelier.dupliquerFiche(+donnees.dupliquerFiche);
      return Atelier.rendreFiches(etat);
    }
    // suppression en deux clics : le premier change le texte du bouton, le second supprime
    if (donnees.supprimerFiche) {
      if (donnees.confirmation !== "1") {
        bouton.dataset.confirmation = "1";
        bouton.textContent = "Supprimer pour de bon ?";
        return;
      }
      const copie = structuredClone(Atelier.fiches()),
        [fiche] = copie.splice(+donnees.supprimerFiche, 1);
      // si la fiche supprimée est celle qui est ouverte, elle redevient une fiche non enregistrée
      if (fiche.id === Atelier.doc.id) Atelier.doc.id = null;
      Atelier.ecrireFiches(copie);
      Atelier.dessiner();
      return Atelier.rendreFiches(etat);
    }
  },
  /** Duplique la fiche enregistrée n° i : nouvel identifiant, nom « (copie) », rangée juste après l'originale. */
  dupliquerFiche(/** @type {number} */ i) {
    /** @type {import('./atelier.js').FicheAtelier[]} */
    const copie = structuredClone(Atelier.fiches());
    const fiche = structuredClone(copie[i]);
    fiche.id = "f" + Date.now().toString(36);
    fiche.nom += " (copie)";
    fiche.modifiee = new Date().toISOString();
    copie.splice(i + 1, 0, fiche);
    Atelier.ecrireFiches(copie);
  },
  /* un champ d'une carte modifié : nom, niveau ou domaine de la fiche */
  changerFiches(/** @type {Event} */ evenement, /** @type {EtatDesFiches} */ etat) {
    const cible = /** @type {HTMLInputElement} */ (evenement.target),
      donnees = cible.dataset;
    if (donnees.nom !== undefined)
      Atelier.changerFiche(+donnees.nom, (/** @type {import('./atelier.js').FicheAtelier} */ x) => {
        x.nom = cible.value.trim() || x.nom;
      });
    else if (donnees.rangementNiveau !== undefined) {
      Atelier.changerFiche(+donnees.rangementNiveau, (/** @type {import('./atelier.js').FicheAtelier} */ x) => {
        if (cible.value) x.niveau = cible.value;
        else delete x.niveau;
      });
      Atelier.rendreFiches(etat);
    } else if (donnees.rangementDomaine !== undefined) {
      Atelier.changerFiche(+donnees.rangementDomaine, (/** @type {import('./atelier.js').FicheAtelier} */ x) => {
        if (cible.value) x.domaine = cible.value;
        else delete x.domaine;
        if (!Atelier.PARTIES[/** @type {string} */ (x.domaine)]?.[/** @type {string} */ (x.sous)]) delete x.sous;
      });
      Atelier.rendreFiches(etat);
    }
  },
};
Atelier.declarerPartie(PARTIE_DE_LA_FENETRE_DES_FICHES);
/** Les membres de la fenêtre des fiches (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_DE_LA_FENETRE_DES_FICHES} MembresDeLaFenetreDesFiches */
