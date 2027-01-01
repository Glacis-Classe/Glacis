/* =====================================================================
   POINTS D'ACCROCHE
   Un module annonce ce qui vient de se passer (« dossier branché », « vue affichée »…) et les autres
   modules s'y abonnent, au lieu de redéfinir ses fonctions (les « couches » : build/dependances.mjs les refuse).
   Les abonnés sont appelés dans l'ordre où ils se sont abonnés (l'ordre où esbuild exécute les modules, qui n'est écrit
   nulle part), sauf ceux qui demandent un ordre (Crochets.sur(nom, f, {ordre})) : un abonné qui dépend d'un autre le
   dit, il ne compte pas sur l'ordre de chargement. Une erreur chez un abonné est notée dans le journal des erreurs sans
   empêcher les suivants.

   Accroches existantes :
     dossier:branche  (après Dossier.brancher, attendu)      dossier:recharge (après Dossier.recharger, attendu)
     dossier:repris   (coeur/stockage-postes.js, stockage-ecritures.js : une donnée d'ici vient de recevoir ce qu'un autre
                       poste a enregistré : sa clé, ce qu'elle disait avant et, si la version d'ici est mise de côté, ce que les
                       deux postes avaient en commun ; un abonné n'écrit pas dans cette donnée)
     vue:quitter      (avant afficherVue : un abonné qui renvoie false retient la vue actuelle)
     vue:affichee     (après afficherVue : v, avant)          rafraichir       (fin de toutRafraichir)
     panneau:demande  (début de Panneaux.ouvrir / basculer : un abonné qui renvoie true a traité la demande)
     panneau:ouvert   (fin de Panneaux.ouvrir : p, id, deja)  panneau:fermeture (début de Panneaux.fermer : id, p)
     tableau:rendu    (fin de Tableau.rendre)            rituels:rendu    (fin de Rituels.rendre)
     appel:ecrit      (après eleves/appel.js ecrireAppel, pour aujourd'hui : l'appel du jour vient de changer)
     profils:quitte   (rituels/profils-niveaux.js Profils.basculer, avant de capturer les réglages du niveau quitté)
     profils:change   (Profils.basculer, après le changement de niveau : v, le nouveau niveau)
     journee:rendu    (fin de rendreJournee : e = etatJournee())
     edt:change       (après EdtDonnees.ecrireEdt / ecrireCj : {edt:true} ou {jours:[…]})
     accueil:change   (après un changement de l'Accueil à widgets : "taille", "ajout", "retrait", "deplacement", "defaut")
     ecriture:chargee (la police cursive Marelle est chargée : coeur/ecriture-cursive.js)
     vue:changee      (dans afficherVue, la vue posée, avant le dessin : v)   dock:rendu (fin de Lanceur.rendre)
     volet:ouvert     (coeur/volet.js : le volet vient de prendre sa place à côté de l'écran : l'identifiant de son contenu)
     volet:ferme      (coeur/volet.js : il vient de la rendre, fermé, en languette ou parce qu'on change d'écran)
     classe:ouvrir / reglages:ouvrir (un écran sans élèves ou sans dossier propose d'ouvrir la fenêtre Élèves ou les Réglages ; abonnés : eleves/classe.js, accompagnement/reglages.js)
     preparer:ouvrir  (« Ouvrir dans Préparer », depuis une activité de la Journée : la date du jour montré ; abonné : preparer/preparer.js)
     dock:epingle     (une tuile épinglée ou retirée depuis le menu du dock : clé)
     metiers:change   (eleves/metiers.js : les métiers de la semaine attribués ou retirés ; les widgets se redessinent)
     ordre:change     (eleves/ordre-des-prenoms.js : l'ordre ou la disposition des prénoms d'une fonctionnalité vient de changer :
                       « appel », « cantine »… ; les écrans de cette fonctionnalité se redessinent)
     classe:niveaux   (eleves/classe.js : les niveaux de la classe ont changé ; le fichier Excel de l'emploi du temps suit)
     zone:redessinee  (journee/rendu.js : la date ou une icône « En ce moment » / « Ensuite » vient d'être réécrite : la zone « date », « nowIc », « nextIc » ; les thèmes y reposent leurs ornements)
     verrou:ferme     (coeur/code-protection.js : le code vient de cesser de valoir, avant que les écrans protégés se ferment ;
                       les textes que l'enseignant écrivait et que rien n'a enregistrés)
     verrou:ouvert    (coeur/code-protection.js : le bon code vient d'être donné)
     verrou:texte     (coeur/dialogue-protege.js garderLeTexte : un texte validé, puis une question que le verrou a arrêtée)
     fenetres:fermees (coeur/ecrans-proteges.js : Glacis vient de fermer ses fenêtres pour effacer un élève ; les textes que
                       l'enseignant y écrivait et que rien n'a enregistrés)
     eleve:efface     (eleves/effacer-un-eleve.js : cet élève n'est plus nulle part dans les données ; ce qui garde un prénom hors
                       d'une fenêtre l'oublie : élève choisi, feuille d'impression, « Annuler »)
     atelier:vider    (eleves/recherche-d-un-prenom.js : l'enseignant vide la fiche en cours de l'Atelier, attendu ; abonné :
                       atelier/atelier-fiches.js)
     presentation:change (documents/presentation.js : la présentation d'un PDF vient de s'ouvrir ou de se fermer ; ce qui flotte
                       au-dessus de l'écran change d'hôte : Presentation.hote)
     projecteur:demande (la lampe torche de la capsule du mode TBI ou du dock des tableaux : allumer au centre de l'écran, ou
                       éteindre ; abonné : outils/projecteur.js, qui pose « projecteurAllume » sur la page)
     message          (coeur/messages.js toast : msg, type ; à chaque message, même ceux qui ne s'affichent plus)
   =====================================================================
   Couche : socle (coeur/). N'emploie rien ; employé par presque tous les modules.
   Données : aucune.
   Accroches : le registre lui-même (liste dans docs/ARCHITECTURE.md). */
/** Les accroches : sur(nom, f), annoncer(nom, …), permis(nom, …), signaler(nom, erreur) ; liste dans docs/ARCHITECTURE.md. */
const Crochets = {
  /** les abonnés de chaque accroche, dans l'ordre où ils passent ; ce que chacun reçoit est vérifié à l'entrée (sur,
   *  annoncer : AccrochesDeGlacis) @type {Record<string, ((...valeurs: any[]) => unknown)[]>} */
  liste: {},
  /** S'abonne à une accroche (la liste, avec ce que chacune donne : AccrochesDeGlacis, coeur/types-communs.d.ts).
   *  @template {keyof AccrochesDeGlacis} Nom
   *  @param {Nom} nom @param {(...valeurs: AccrochesDeGlacis[Nom]) => unknown} fonction
   *  @param {{ordre?: number}} [o] ordre : les abonnés de plus petit ordre passent d'abord (0 par défaut ; à égalité,
   *  dans l'ordre où ils se sont abonnés, c'est-à-dire l'ordre de chargement). Un abonné qui dépend d'un autre le dit ainsi
   *  (esbuild exécute les modules dans l'ordre de leurs import, qui n'est écrit nulle part et peut changer). */
  sur(nom, fonction, { ordre = 0 } = {}) {
    const abonnes = (this.liste[nom] ||= []),
      ordres = (this._ordres[nom] ||= []);
    let i = ordres.length;
    while (i > 0 && ordres[i - 1] > ordre) i--;
    abonnes.splice(i, 0, fonction);
    ordres.splice(i, 0, ordre);
  },
  /** l'ordre de chaque abonné, rang pour rang avec liste @type {Record<string, number[]>} */
  _ordres: {},
  /** Note une erreur survenue dans un abonné. @param {string} nom @param {unknown} e */
  signaler(nom, e) {
    try {
      reportError(e);
    } catch {
      console.error(nom, e);
    }
  },
  /** Tous les abonnés, sans attendre.
   *  @template {keyof AccrochesDeGlacis} Nom @param {Nom} nom @param {AccrochesDeGlacis[Nom]} valeurs */
  annoncer(nom, ...valeurs) {
    for (const fonction of this.liste[nom] || []) {
      try {
        fonction(...valeurs);
      } catch (e) {
        this.signaler(nom, e);
      }
    }
  },
  /** Tous les abonnés, l'un après l'autre, en attendant chacun.
   *  @template {keyof AccrochesDeGlacis} Nom @param {Nom} nom @param {AccrochesDeGlacis[Nom]} valeurs */
  async attendre(nom, ...valeurs) {
    for (const fonction of this.liste[nom] || []) {
      try {
        await fonction(...valeurs);
      } catch (e) {
        this.signaler(nom, e);
      }
    }
  },
  /** Vrai si un abonné renvoie true (il a pris la demande en charge).
   *  @template {keyof AccrochesDeGlacis} Nom @param {Nom} nom @param {AccrochesDeGlacis[Nom]} valeurs */
  traite(nom, ...valeurs) {
    for (const fonction of this.liste[nom] || []) {
      try {
        if (fonction(...valeurs) === true) return true;
      } catch (e) {
        this.signaler(nom, e);
      }
    }
    return false;
  },
  /** Faux si un abonné renvoie false (il retient l'action).
   *  @template {keyof AccrochesDeGlacis} Nom @param {Nom} nom @param {AccrochesDeGlacis[Nom]} valeurs */
  permis(nom, ...valeurs) {
    for (const fonction of this.liste[nom] || []) {
      try {
        if (fonction(...valeurs) === false) return false;
      } catch (e) {
        this.signaler(nom, e);
      }
    }
    return true;
  },
};

export { Crochets };
