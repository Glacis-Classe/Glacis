/* CONFIGURATION DE LA CLASSE (Réglages) : un niveau, cours double, cours triple
   - Le choix se fait dans les Réglages ; au moment de le valider, Glacis
     propose les réglages utiles pour chaque fonction (case à cocher par
     proposition). Tout reste ensuite réglable un par un.
   - Le fichier Excel de l'emploi du temps suit les niveaux : colonnes
     « Activité CE1 », « Détail CE1 »… pour chaque niveau en plus du premier,
     liste « Avec l'enseignant » (CP, CE1, les deux…). Les colonnes d'un niveau
     retiré sont mises de côté (« (non utilisé) … ») : rien n'est effacé.
     Le fichier adapté n'est pas relu (il sert à importer, sur demande) ; l'export
     (EdtXlsx.classeur) part du modèle adapté de la même façon.
   Couche : fonctions (journee/). Emploie Excel (EdtXlsx, EdtNiveaux : edt-excel.js et edt-excel-export.js), les profils
     de niveau (rituels/profils-niveaux.js) et les rituels, la Numération (tableaux/), la classe et les groupes (eleves/),
     les résultats et le socle.
   Données : écrit la section « classe » des préférences (par Prefs) ; les autres réglages par leurs propriétaires
     (Classe.enregistrer, Resultats.enregistrer, ritRegler, Groupes.regler…).
   Accroches : aucune ; les Réglages (accompagnement/reglages.js) l'appellent.
   Pourquoi ainsi : l'adaptation du fichier Excel aux niveaux (EdtNiveaux) est dans edt-excel-export.js : ce module et Excel ne s'emploient pas l'un l'autre. */
import { toutRafraichir } from "../coeur/application.js";
import { Dialogue } from "../coeur/dialogues.js";
import { DOSSIER_NOM } from "../coeur/edition.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { Classe } from "../eleves/classe.js";
import { NIVEAUX, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { Groupes } from "../eleves/panneau-eleves.js";
import { EdtNiveaux } from "./edt-excel-export.js";
import { EdtXlsx } from "./edt-excel.js";
import { Resultats } from "../resultats/resultats.js";
import { PROFIL_DEFAUT, Profils } from "../rituels/profils-niveaux.js";
import { ritRegler } from "../rituels/rituels.js";
import { reglagesNumeration, Tableau } from "../tableaux/tableaux.js";

/** @type {Object<number, string>} */
const CONF_NOMS = { 1: "Classe à un niveau", 2: "Cours double", 3: "Cours triple" };
/** Un réglage proposé quand on change la configuration : sa clé, son titre, ce qu'il fera, s'il est conseillé (oui) et
 *  s'il est impossible (off). @typedef {{k: string, titre: string, texte: string, oui: boolean, off?: boolean}} ReglageProposeDeLaClasse */

/** Une case à cocher de la fenêtre des réglages proposés : cochée d'avance si le réglage est conseillé, grisée s'il n'est
 *  pas possible (par exemple sans fichier Excel ni dossier relié). @param {ReglageProposeDeLaClasse} item */
function caseDeReglageHtml(item) {
  const coche = item.oui && !item.off ? html` checked` : "";
  const grise = item.off ? html` disabled` : "";
  return html`<label class="ligneProprieteConfiguration${item.off ? " off" : ""}">\
<input type="checkbox" data-cle-propriete="${item.k}"${coche}${grise}>\
<span><b>${item.titre}</b><small>${item.texte}</small></span></label>`;
}
/** Ce que la configuration fera du fichier Excel de l'emploi du temps : colonnes ajustées, export, ou rien sans dossier.
 *  @param {FichierDeLaClasse|null|undefined} fichierExcel le fichier relié, s'il y en a un
 *  @param {boolean} multi plusieurs niveaux @param {string[]} niveaux */
function texteDeLEmploiDuTemps(fichierExcel, multi, niveaux) {
  if (fichierExcel && multi)
    return `Colonnes « Activité » et « Détail » pour ${niveaux
      .slice(1)
      .map(niveau => "le " + niveau)
      .join(
        " et "
      )}, liste « Avec l'enseignant » (${[...niveaux, niveaux.length === 2 ? "les deux" : "tous"].join(", ")}). Les colonnes d'un niveau retiré sont mises de côté, rien n'est effacé.`;
  if (fichierExcel)
    return "Les colonnes des autres niveaux sont mises de côté (rien n'est effacé) : une seule activité par créneau.";
  if (Store.dir)
    return "Exporter l'emploi du temps de Glacis vers Excel (Glacis/reglages), avec les colonnes de ces niveaux.";
  return "Le fichier exporté aura les colonnes de ces niveaux (dossier « " + DOSSIER_NOM + " » à connecter).";
}

/** Les profils d'un cours double : le niveau en place (actif) et les réglages de chacun.
 *  @typedef {Record<string, string|import("../rituels/profils-niveaux.js").ProfilDeNiveau>} ProfilsDeLaClasse */
/** La configuration de la classe (Réglages) : un niveau, cours double ou triple ; la section des Réglages, les propositions de réglages par fonction et leur application. */
const ConfigClasse = {
  /** @param {string[]} niveaux */
  nom(niveaux) {
    return niveaux.length > 1 ? `${CONF_NOMS[niveaux.length]} ${niveaux.join("-")}` : `Classe de ${niveaux[0]}`;
  },
  /** La section des Réglages. @param {?HTMLElement} contexte où la dessiner @param {() => void} relancer redessine les Réglages */
  section(contexte, relancer) {
    if (!contexte) return;
    /** @type {string[]} */
    let selection = [...niveauxClasse()];
    /** Dessine la section de configuration de la classe. */
    const dessiner = () => {
      const niveauxActuels = niveauxClasse(),
        diff = selection.join() !== niveauxActuels.join(),
        nomC = Prefs.lire().classe || "";
      const boutonsDeNiveau = NIVEAUX.map(
        niveau =>
          html`<button class="btn${selection.includes(niveau) ? " on" : ""}" data-niveau-configuration="${niveau}">${niveau}</button>`
      );
      const aide = diff
        ? "Glacis vous proposera les réglages utiles ; vous choisirez lesquels appliquer."
        : `Configuration actuelle : ${this.nom(niveauxActuels)}. Cliquez sur les niveaux pour la changer (trois au plus).`;
      // la section : boutons des niveaux, « Appliquer cette configuration… », nom de la classe
      contexte.innerHTML = html`<p class="small" style="margin-top:0">Une classe à un niveau, un cours double ou un cours triple : \
la journée se partage en couloirs par niveau, le fichier Excel de l'emploi du temps reçoit une colonne par niveau, \
les rituels, les outils et les résultats s'adaptent.</p>
        <div class="ligne ligneNiveauxConfiguration">${boutonsDeNiveau}<b class="nomNiveauConfiguration">${this.nom(selection)}</b></div>
        <div class="ligne"><button class="btn actionPrincipale" id="boutonAppliquerConfiguration"${diff ? "" : html` disabled`}>Appliquer cette configuration…</button>
          <span class="small">${aide}</span></div>
        <div class="ligne"><label class="small" for="configurationNomClasse">Nom de la classe</label>\
<input type="text" id="configurationNomClasse" value="${nomC}" placeholder="${niveauxActuels.join("-")} B" \
  maxlength="30"><span class="small">Affiché dans le cahier journal et le livret.</span></div>`;
      // un clic sur un niveau l'ajoute ou le retire : un niveau au moins, trois au plus
      contexte.querySelectorAll("[data-niveau-configuration]").forEach(
        bouton =>
          (bouton.onclick = () => {
            const valeur = /** @type {string} */ (bouton.dataset.niveauConfiguration);
            if (selection.includes(valeur)) {
              if (selection.length > 1) selection = selection.filter(niveau => niveau !== valeur);
            } else {
              if (selection.length >= 3) return toast("Trois niveaux au plus (cours triple).", "warn");
              selection = NIVEAUX.filter(niveau => niveau === valeur || selection.includes(niveau));
            }
            dessiner();
          })
      );
      elementExige("#boutonAppliquerConfiguration", contexte).onclick = async () => {
        if (await this.proposer(selection)) relancer();
        else dessiner();
      };
      elementExige("#configurationNomClasse", contexte).onchange = evenement => {
        Prefs.ecrire({ classe: /** @type {HTMLInputElement} */ (evenement.target).value.trim() });
      };
    };
    dessiner();
  },
  /** Les réglages proposés pour une configuration, à cocher ; vrai si on les a appliqués. @param {string[]} niveaux */
  async proposer(niveaux) {
    const multi = niveaux.length > 1,
      niveauxActuels = niveauxClasse(),
      nomC = Prefs.lire().classe || "",
      h = await EdtXlsx.handle();
    // réglages proposés ; ceux réservés aux classes à plusieurs niveaux disparaissent pour une classe à un seul niveau
    const items = /** @type {ReglageProposeDeLaClasse[]} */ (
      [
        multi && {
          k: "eleves",
          titre: "Le niveau de chaque élève",
          texte: "Ouvrir la liste des élèves pour indiquer le niveau de chacun (par défaut : le " + niveaux[0] + ").",
          oui: true,
        },
        {
          k: "edt",
          titre: "Emploi du temps (fichier Excel)",
          oui: !!h || !!Store.dir,
          texte: texteDeLEmploiDuTemps(h, multi, niveaux),
          off: !h && !Store.dir,
        },
        {
          k: "rituels",
          titre: multi ? "Rituels et outils, niveau par niveau" : `Rituels et outils du ${niveaux[0]}`,
          oui: true,
          texte: multi
            ? `Numération, Flash Maths, problèmes et mot du jour réglés sur les repères de chaque niveau ; un bouton ${niveaux.join(" / ")} passe de l'un à l'autre.`
            : `Numération, Flash Maths, problèmes et mot du jour réglés sur les repères du ${niveaux[0]}.`,
        },
        {
          k: "resultats",
          titre: "Résultats : banque des attendus",
          oui: true,
          texte: `Les attendus des programmes du ${niveaux.join(", du ")} proposés pour vos compétences.`,
        },
        multi && {
          k: "groupes",
          titre: "Groupes par niveau",
          oui: false,
          texte: "Le panneau Élèves fait les groupes niveau par niveau (on peut toujours les mélanger).",
        },
        {
          k: "nom",
          titre: "Nom de la classe",
          oui: !nomC || !niveaux.every(niveau => nomC.toUpperCase().includes(niveau)),
          texte: `« ${niveaux.join("-")} » dans le cahier journal et le livret${nomC ? ` (au lieu de « ${nomC} »)` : ""}.`,
        },
      ].filter(Boolean)
    );
    // la fenêtre : une case par réglage ; la réponse est l'ensemble des cases cochées, ou null si on annule
    const reponse = await Dialogue.ouvrir(
      html`<h3>${this.nom(niveaux)} : réglages proposés</h3>
      <p class="small">${niveauxActuels.join() === niveaux.join() ? "" : `Aujourd'hui : ${this.nom(niveauxActuels)}. `}Cochez \
ce que Glacis doit régler pour vous ; tout reste modifiable ensuite, fonction par fonction.</p>
      <div class="proprietesConfiguration">${items.map(caseDeReglageHtml)}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><span style="flex:1"></span><button class="btn actionPrincipale" data-ok>Appliquer</button></div>`,
      (/** @type {HTMLElement} */ dialogue, /** @type {(reponse: Set<string>|null) => void} */ fermer) => {
        dialogue.classList.add("dialogueConfigurationClasse");
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        elementExige("[data-ok]", dialogue).onclick = () =>
          fermer(
            new Set(
              [...dialogue.querySelectorAll("[data-cle-propriete]:checked")].map(
                i => /** @type {string} */ (i.dataset.clePropriete)
              )
            )
          );
      }
    );
    // « Annuler » : rien n'est changé
    if (!reponse) return false;
    await this.appliquer(niveaux, reponse);
    return true;
  },
  /** Applique les niveaux choisis à la classe. @param {string[]} niveaux @param {Set<string>} choix les cases cochées */
  async appliquer(niveaux, choix) {
    // « faits » garde les réglages réellement appliqués, pour le message final
    const faits = [this.nom(niveaux)];
    {
      // toujours fait, quelles que soient les cases cochées : les niveaux de la classe
      const e = structuredClone(Store.get("eleves"));
      e.niveaux = [...niveaux];
      Classe.enregistrer(e);
    }
    if (choix.has("rituels")) {
      this.appliquerAuxRituels(niveaux);
      faits.push("rituels et outils");
    }
    if (choix.has("resultats")) this.appliquerAuxResultats(niveaux, faits);
    if (choix.has("groupes")) {
      Groupes.regler(x => (x.parNiveau = true));
      faits.push("groupes par niveau");
    }
    if (choix.has("nom")) {
      Prefs.ecrire({ classe: niveaux.join("-") });
    }
    if (choix.has("edt")) await this.appliquerALEmploiDuTemps(niveaux, faits);
    // tout redessiner, puis annoncer ce qui a été appliqué
    toutRafraichir();
    toast(`Configuration appliquée : ${faits.join(", ")}.`, undefined, 7000);
    // la liste des élèves s'ouvre en dernier, pour indiquer le niveau de chacun
    if (choix.has("eleves")) setTimeout(() => Classe.ouvrir(), 300);
  },
  /** Rituels et outils : un profil de repères par niveau quand la classe en a plusieurs. @param {string[]} niveaux */
  appliquerAuxRituels(niveaux) {
    const prof = (/** @type {string} */ niveau) => structuredClone(PROFIL_DEFAUT[niveau] || PROFIL_DEFAUT.CP);
    /** @type {ProfilsDeLaClasse | undefined} */
    let profils;
    if (niveaux.length > 1) {
      /** @type {ProfilsDeLaClasse} */
      const reperes = { actif: niveaux[0] };
      niveaux.forEach(niveau => (reperes[niveau] = prof(niveau)));
      profils = reperes;
    }
    Profils.remplacer(profils);
    ritRegler(reglage => (reglage.niveau = niveaux[0]));
    Profils.appliquer(prof(niveaux[0]));
    try {
      Tableau.bandeNiveau(reglagesNumeration().rang);
    } catch {
      // sans conséquence : le tableau de numération n'est pas ouvert, il lira les niveaux à son ouverture
    }
  },
  /** Résultats : la banque des attendus suit les niveaux. @param {string[]} niveaux @param {string[]} faits ce qui a été appliqué */
  appliquerAuxResultats(niveaux, faits) {
    try {
      const copie = structuredClone(Store.get("resultats"));
      copie.niveaux = [...niveaux];
      Resultats.enregistrer(copie);
      Resultats.retablir({ donneesEnMemoire: null });
      faits.push("banque des attendus");
    } catch (e) {
      JournalErreurs.rattrapee(e, "configuration de la classe : niveaux des Résultats");
    }
  },
  /** Emploi du temps : le fichier Excel est mis à jour s'il existe, sinon exporté (dossier connecté).
   *  @param {string[]} niveaux @param {string[]} faits ce qui a été appliqué */
  async appliquerALEmploiDuTemps(niveaux, faits) {
    if (await EdtXlsx.handle()) {
      const resultat = await EdtNiveaux.majFichier(niveaux);
      if (resultat === "maj" || resultat === "ok") faits.push("fichier Excel de l'emploi du temps");
    } else if (Store.dir) {
      if (await EdtXlsx.exporter()) faits.push("emploi du temps exporté vers Excel");
    }
  },
};

export { ConfigClasse };
