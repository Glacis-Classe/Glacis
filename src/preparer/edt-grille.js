/* PRÉPARER › EMPLOI DU TEMPS ET LA SEMAINE EN GRILLE HORAIRE (décision D2 révisée du 11 novembre 2026 :
   la grille seule, la vue en liste est retirée)
   · LIRE (4 a) : un axe des heures commun à tous les jours ; chaque horaire de la semaine est une borne, une tranche a
     la hauteur de sa durée, étirée pour qu'une activité courte reste lisible ; récréations et pause méridienne communes à
     tous les jours en bandes (la pause méridienne resserrée) ; jour courant en couleur, trait « maintenant » ;
     cours double ou triple : une voie par niveau ; activités en même temps (∥) côte à côte ; chevauchement en rouge.
   · ÉCRIRE (4 b) : glisser une activité (pas de 5 minutes ; vers un autre jour aussi) ; lâchée sur une autre activité :
     elles échangent leur place (leur jour et leur horaire), ou, sur son tiers droit, elle a lieu en même temps (∥, ou un
     niveau chacun en cours double) ; tirer son bord bas (durée),
     « Décaler la suite » (prefs.edtDecaler : les activités qui suivent sans interruption, jusqu'à une pause, glissent
     d'autant), chevauchement en rouge pendant le geste ; un clic ouvre le panneau d'édition unique (titre, matière,
     nouvelle matière, horaires, niveau, description, documents joints, rituel rattaché, en même temps, scinder, fusionner,
     retirer) ; « + » en haut d'un jour ajoute une activité après la dernière ; un clic dans un créneau vide crée une activité (le trou entier s'il dure une heure au plus).
     Récréations et pause méridienne (15 novembre 2026) : la bande commune à tous les jours se glisse (tous les jours à la
     fois) et un clic la règle (titre, horaires, retirer) ; une pause propre à un jour se glisse dans son jour ; l'activité
     juste avant et celle juste après suivent, aucune autre n'est recouverte (Creneaux.bougerPause, glisser-creneaux.js).
   Chaque colonne fournit lire() et ecrire(nv, msg) (ma-journee.js : PreparerJournee.enregistrerType pour l'emploi du temps,
   CJ.enregistrerPlan pour un jour) ; chaque geste est un geste d'Annuler (preparer/annuler.js).
   · UN GESTE VISE CE QUE L'ON VOIT : la grille garde les activités qu'elle a dessinées (affichees). Une carte porte son rang
     parmi elles ; au moment d'écrire, l'activité se retrouve dans lire() par son identifiant (journee/activite-affichee.js),
     car un autre poste a pu changer la liste depuis le dessin.
   · LE PANNEAU EST COMMUN (11 novembre 2026, harmonisation) : « Le jour » (preparer/apres-classe.js, quoi « jour ») l'ouvre aussi,
     dans Préparer et sur l'Accueil après la classe ; pour un jour (La semaine, Le jour), il porte en plus la « Séance du
     jour » (contenu) et le « Matériel » ; le rituel rattaché (volume horaire) n'est que dans l'emploi du temps.
   Couche : fonctions (preparer/) ; les gestes et le panneau sont des parties de l'objet (edt-grille-gestes.js,
     edt-grille-panneau.js : EdtGrille.declarerPartie) ; l'axe, les places, les cartes et les colonnes sont des
     fonctions libres (edt-grille-axe.js, -places.js, -cartes.js, -colonnes.js) ; emploie les élèves (niveauxClasse) et la
     journée (journee/edt-modele.js) ; Ma journée, l'impression, les périodes et « Le jour » (apres-classe.js) l'emploient.
   Données : lit l'emploi du temps (Store « edt » : alternance, par les cartes) ; n'écrit rien elle-même (les colonnes écrivent).
   Accroches : écoute « vue:quitter » (ferme le panneau). */
import { Crochets } from "../coeur/crochets.js";
import { $, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { maintenant } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { direQuElleNEstPlusLa, rangDeLActiviteAffichee } from "../journee/activite-affichee.js";
import { assurerIdsCreneaux } from "../journee/edt-modele.js";
import { EdtChrono } from "./edt-chrono.js";
import { calculerMise, hauteurDisponible, htmlAxe } from "./edt-grille-axe.js";
import { ouvrirPanneauBande } from "./edt-grille-bandes.js";
import { laisserLaPlaceAuxTitres } from "./edt-grille-cartes.js";
import {
  activitesVisibles,
  brancherGrille,
  creerConteneur,
  htmlBande,
  htmlColonnes,
  teteHtml,
  traitMaintenant,
} from "./edt-grille-colonnes.js";
import { redessinerApresLeGeste } from "./edt-grille-panneau-curseur.js";
import { calculerPlaces, chevauche } from "./edt-grille-places.js";
import { Preparer } from "./preparer.js";

/** Une ressource jointe à une activité (document, lien, outil…).
 *  @typedef {import("../journee/pieces-jointes.js").Ressource} Ressource */
/** L'autre activité d'une activité de l'emploi du temps quand les semaines A et B diffèrent.
 *  @typedef {{titre?: string, type?: string, icone?: string, modifType?: boolean, detail?: string}} ActiviteDeLaSemaineB */
/** Une activité de la grille : une ligne de l'emploi du temps ou d'un jour (heures « HH:MM »).
 *  @typedef {{id?: string, debut: string, fin: string, titre: string, type: string, icone?: string, niveau?: string,
 *    parallele?: boolean, contenu?: string, variante?: string, detail?: string, ressources?: Ressource[],
 *    compte?: string, domaine?: string, lieu?: string, intervenant?: string, materiel?: string, modifType?: boolean,
 *    lettreSemaine?: string, enSemaineB?: ActiviteDeLaSemaineB,
 *    enseignant?: import("../journee/presence-enseignant.js").MomentsParNiveau, avec?: string,
 *    variantesParNiveau?: Object<string, import("../journee/edt-modele.js").VarianteDeNiveau>}} Creneau */
/** Un jour (ou « le jour » de l'Accueil) de la grille : ce qu'il montre et comment lire et écrire ses activités.
 *  @typedef {{cle: string, titre?: string, sousTitre?: string, nomJour?: string, attr?: string, auj?: boolean,
 *    off?: boolean, un?: boolean, plan?: Creneau[], fond?: Creneau[], lire: () => Creneau[],
 *    ecrire: (plan: Creneau[], message?: string) => unknown, outils?: string, sous?: string,
 *    vide?: string, demanderLeCode?: () => Promise<boolean>|null}} ColonneDeGrille demanderLeCode : le code à demander avant
 *  de calculer un changement (null : rien à demander) */
/** L'activité choisie : une activité (sa colonne, son identifiant, et ce que l'on voyait d'elle quand elle n'en a pas) ou
 *  une bande commune (ses horaires ; enEcriture : ses jours s'enregistrent, elle n'est pas encore commune à tous).
 *  nouveau : elle vient d'être créée ; curseurDonne : son titre a déjà reçu le curseur.
 *  @typedef {{cle?: string, id?: string, affichee?: Creneau, nouveau?: boolean, curseurDonne?: boolean, bande?: boolean,
 *    debut?: string, fin?: string, enEcriture?: boolean}} Selection */
/** Ce que l'axe du temps lit d'une activité : ses horaires (et son type, pour reconnaître une pause).
 *  @typedef {Pick<Creneau, "debut" | "fin"> & Partial<Creneau>} PlageHoraire */
/** Une récréation ou la pause méridienne présente à la même heure dans tous les jours (horaires en minutes).
 *  @typedef {{creneau: PlageHoraire, debut: number, fin: number, midi: boolean}} BandeCommune */
/** L'axe du temps : les instants (minutes), la conversion minutes ↔ position verticale (px) et les bandes communes.
 *  @typedef {{instants: number[], y: (minutes: number) => number, minutes: (position: number) => number,
 *    total: number, bandes: BandeCommune[], debut: number, fin: number}} Mise */
/** Un morceau de l'axe du temps entre deux instants consécutifs (durée en minutes ; midi : la bande de midi qu'il
 *  traverse, s'il y en a une).
 *  @typedef {{debut: number, fin: number, dur: number, midi?: BandeCommune}} Segment */
/** Les positions (px) des instants de l'axe : chaque instant de l'axe y est, donc « get » rend toujours un nombre.
 *  @typedef {Omit<Map<number, number>, "get"> & {get: (cle: number) => number}} PositionsConnues */
/** La place d'une activité dans son jour (groupe : sa voie, w : le nombre de voies qu'elle couvre, k : son rang parmi
 *  celles qui se partagent la largeur, x0 et x1 : sa part de la largeur, entre 0 et 1).
 *  @typedef {{creneau: Creneau, i: number, groupe: number, w: number, debut: number, fin: number, k: number,
 *    colonnes: number, x0: number, x1: number, conflit: boolean}} Bloc */
/** Ce qu'une carte écrit à côté de son titre (la description d'une activité, la séance d'un jour) : une fonction de
 *  l'activité.
 *  @typedef {(creneau: Creneau) => string|undefined} DetailDeCarte */
/** Ce que la grille retient d'un dessin à l'autre (affichees, fondsAffiches : les activités dessinées de chaque colonne).
 *  @typedef {{selection: Selection|null, colonnes: ColonneDeGrille[], affichees: Creneau[][], fondsAffiches: Creneau[][],
 *    L: Mise, finGeste: number, quoi?: string, detail?: DetailDeCarte}} EtatDeLaGrille */
/** Les membres de la grille écrits dans ce fichier (« this » y est la grille entière, avec ses parties).
 *  @typedef {EtatDeLaGrille & {
 *    retablir: (etat: Partial<EtatDeLaGrille>) => void,
 *    declarerPartie: (partie: object) => void,
 *    PAS: number,
 *    decaler: () => boolean,
 *    pas: (minutes: number) => number,
 *    mise: (plans: PlageHoraire[][], hauteurTotale: number) => Mise,
 *    places: (plan: Creneau[], niveaux: string[], sauf?: (creneau: Creneau) => boolean) => Bloc[],
 *    dessiner: (zone: HTMLElement, quoi: string, colonnesDeLaGrille: ColonneDeGrille[],
 *      options?: {detail?: DetailDeCarte, reserve?: number}) => void,
 *    rouvrirLePanneau: (mise: Mise) => void,
 *    chevauche: (autre: PlageHoraire[], creneau: PlageHoraire) => boolean,
 *    ouvrir: (numeroColonne: number, rang: number) => void,
 *    fermer: () => void}} MembresDeLaGrille */
/** Les membres que la partie « gestes » (edt-grille-gestes.js) ajoute à la grille.
 *  @typedef {import("./edt-grille-gestes.js").MembresDesGestes} MembresDesGestes */
/** Les membres que la partie « panneau » (edt-grille-panneau.js) ajoute à la grille.
 *  @typedef {import("./edt-grille-panneau.js").MembresDuPanneau} MembresDuPanneau */
/** La grille entière : ses membres, plus ceux de ses deux parties.
 *  @typedef {MembresDeLaGrille & MembresDesGestes & MembresDuPanneau} GrilleEntiere */

/** La grille horaire de Préparer (emploi du temps, semaine) : axe du temps, cartes, gestes et panneau d'édition commun.
 *  Elle s'écrit en trois fichiers (celui-ci et deux parties que declarerPartie lui ajoute au chargement) : « this »
 *  y est la grille entière, et les autres modules la voient entière aussi. */
const EdtGrille = /** @type {GrilleEntiere} */ (
  /** @type {MembresDeLaGrille & ThisType<GrilleEntiere>} */ ({
    /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
     *  lieu d'écrire dans l'objet (règle « chacun chez soi »). */
    retablir(etat) {
      Object.assign(this, etat);
    },
    /** Une partie de la grille écrite dans un autre module (edt-grille-gestes.js, edt-grille-panneau.js) y ajoute ses
     *  membres ; elle ne peut pas en remplacer un (la grille n'est pas écrite en un seul fichier). */
    declarerPartie(partie) {
      for (const k of Object.keys(partie)) {
        if (Object.hasOwn(this, k))
          throw new Error(`EdtGrille.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
        /** @type {Record<string, unknown>} */ (this)[k] = /** @type {Record<string, unknown>} */ (partie)[k];
      }
    },
    PAS: 5,
    selection: null,
    colonnes: [],
    affichees: [],
    fondsAffiches: [],
    /* pas encore d'axe : aucun geste ne peut avoir lieu avant le premier dessin, qui le pose */
    L: /** @type {Mise} */ (/** @type {unknown} */ (null)),
    finGeste: 0,
    decaler() {
      return Prefs.lire().edtDecaler !== false;
    },
    pas(minutes) {
      return Math.round(minutes / this.PAS) * this.PAS;
    },
    /** L'axe du temps de la grille (edt-grille-axe.js) : « plans » sont les listes des jours affichés. */
    mise(plans, hauteurTotale) {
      return calculerMise(plans, hauteurTotale);
    },
    /** La place de chaque activité dans sa colonne (edt-grille-places.js) ; « sauf » dit celles à écarter. */
    places(plan, niveaux, sauf) {
      return calculerPlaces(plan, niveaux, sauf);
    },
    /* ---------- dessiner ----------
     quoi : "type" ou "semaine" ; colonnes : [{cle, titre, attr, auj, off, plan, lire, ecrire, outils, sous, vide}] ;
     reserve : hauteur (px) gardée sous la grille (la bande du volume horaire, edt-horaires.js) */
    /** Dessine la grille horaire dans la zone (et rouvre le panneau de l'activité choisie) : « quoi » est « type »
     *  (emploi du temps) ou « semaine », « colonnesDeLaGrille » les jours. */
    dessiner(
      zone,
      quoi,
      colonnesDeLaGrille,
      { detail = (/** @type {Creneau} */ item) => item.detail, reserve = 0 } = {}
    ) {
      Object.assign(this, { quoi, colonnes: colonnesDeLaGrille, detail });
      const niveaux = niveauxClasse(),
        auj = maintenant();
      const chrono = EdtChrono.actif(); // la jauge de vigilance le long de chaque jour (preparer/edt-chrono.js)
      const conteneurGrille = creerConteneur(quoi, colonnesDeLaGrille, chrono);
      conteneurGrille.innerHTML = html`${teteHtml(quoi, colonnesDeLaGrille, niveaux)}`;
      zone.append(conteneurGrille);
      const corps = /** @type {HTMLElement} */ ($(".grilleCorpsDuJour", conteneurGrille));
      const hauteurTotale = hauteurDisponible(conteneurGrille, corps, reserve);
      const { plans, fonds } = activitesVisibles(colonnesDeLaGrille, niveaux);
      Object.assign(this, { affichees: plans, fondsAffiches: fonds });
      const vus = plans
          .map((plan, indice) => [...plan, ...fonds[indice]])
          .filter((plan, indice) => !colonnesDeLaGrille[indice].off && plan.length),
        mise = (this.L = this.mise(vus.length ? vus : [[{ debut: "08:30", fin: "16:30" }]], hauteurTotale)),
        y = mise.y;
      const iAuj = colonnesDeLaGrille.findIndex(colonne => colonne.auj && !colonne.off),
        minutesActuelles = auj.getHours() * 60 + auj.getMinutes(),
        positionMaintenant =
          iAuj >= 0 && minutesActuelles > mise.debut && minutesActuelles < mise.fin ? y(minutesActuelles) : null;
      const { lab, lignes } = htmlAxe(mise, positionMaintenant);
      const colonnesHtml = htmlColonnes(this, colonnesDeLaGrille, plans, fonds, niveaux, chrono, detail);
      const bandesHtml = mise.bandes.map((bande, indice) => htmlBande(bande, indice, y)).join("");
      const maintHtml = traitMaintenant(positionMaintenant, minutesActuelles, iAuj, colonnesDeLaGrille.length);
      corps.style.height = mise.total + "px";
      corps.innerHTML = html`<div class="grilleEchelleHoraire">${lab}</div><div class="grilleZoneDesCreneaux"><div \
class="grilleLignesDesHeures">${lignes}</div><div class="grilleColonnesDesJours">${colonnesHtml}</div>\
<div class="grilleBandesDeCreneaux">${html.brut(bandesHtml)}</div>${maintHtml}</div>`;
      laisserLaPlaceAuxTitres(corps);
      brancherGrille(this, conteneurGrille, corps, mise);
      this.rouvrirLePanneau(mise);
    },
    /* après le dessin : le panneau de l'activité choisie (ou de la bande choisie) se rouvre, sinon il se ferme */
    rouvrirLePanneau(mise) {
      /* pendant les écritures d'un geste sur une bande (un jour après l'autre), la bande peut manquer : le panneau l'attend */
      const choix = this.selection;
      const bande =
        choix?.bande &&
        mise.bandes.find(candidate => candidate.creneau.debut === choix.debut && candidate.creneau.fin === choix.fin);
      if (bande)
        redessinerApresLeGeste(() => {
          if (this.selection === choix) ouvrirPanneauBande(this, bande);
        });
      else if (choix && !choix.bande) this.panneau();
      else if (!choix?.enEcriture) redessinerApresLeGeste(() => this.selection === choix && this.fermer());
    },
    /** Une activité chevauche-t-elle une autre de son fil, ou une pause ? (edt-grille-places.js) */
    chevauche(autre, creneau) {
      return chevauche(autre, creneau);
    },
    /* ---------- le panneau d'édition unique ---------- */
    ouvrir(numeroColonne, rang) {
      const colonne = this.colonnes[numeroColonne],
        affichee = this.affichees[numeroColonne]?.[rang];
      if (!colonne || !affichee) return;
      if (!affichee.id) assurerIdsCreneaux();
      const plan = colonne.lire(),
        activite = plan[rangDeLActiviteAffichee(plan, affichee)];
      if (!activite) {
        direQuElleNEstPlusLa(affichee);
        return Preparer.rendre();
      }
      this.selection = { cle: colonne.cle, id: activite.id, affichee: activite };
      this.panneau();
    },
    /** Ferme le panneau d'édition et ôte la sélection. */
    fermer() {
      this.selection = null;
      $("#panneauEdit")?.remove();
      document
        .querySelectorAll(".grilleCarte.elementChoisi, .ligneJour.elementChoisi")
        .forEach(element => element.classList.remove("elementChoisi"));
    },
  })
);
/* Échap ferme le panneau ; quitter Préparer le ferme (et l'emploi du temps se rouvrira sur « Toute l'année ») ;
   la grille se recalcule quand la fenêtre change de taille */
document.addEventListener("keydown", evenement => {
  if (
    evenement.key === "Escape" &&
    $("#panneauEdit") &&
    !document.querySelector(".fondDeDialogue, .fenetreEditionCreneau")
  ) {
    EdtGrille.fermer();
  }
});
Crochets.sur("vue:quitter", (/** @type {string} */ ancienneVue, /** @type {string} */ nomVue) => {
  if (ancienneVue === "prep" && nomVue !== "prep") {
    EdtGrille.fermer();
  } else if (ancienneVue === "journee" && EdtGrille.quoi === "jour") EdtGrille.fermer();
  return true;
});
{
  /** @type {ReturnType<typeof setTimeout> | null} */
  let minuteur = null;
  addEventListener("resize", () => {
    clearTimeout(/** @type {ReturnType<typeof setTimeout>} */ (minuteur));
    minuteur = setTimeout(() => {
      if (vue === "prep" && document.querySelector(".grilleSemaine")) Preparer.rendre();
    }, 200);
  });
}

export { EdtGrille };
