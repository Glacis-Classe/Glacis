/* Réglages : le panneau des Réglages (affichage, dossier, classe, élèves, emploi du temps, code, sauvegardes, sites,
   remplaçant, ce poste, visites, raccourcis, mises à jour, erreurs, à propos), rangé en rubriques (RubriquesReglages),
   l'action « Erreurs à transmettre » de l'assistant et l'ouverture des Réglages sur une rubrique.
   Couche : haut (accompagnement/). Emploie les sections que chaque domaine écrit (Themes, ConfigClasse, EdtReglages,
     MiseAJour, JournalErreurs, sectionLiens, Licences), les raccourcis clavier, les visites guidées et le socle ; employé
     par la recherche, l'assistant, les tutoriels et le démarrage.
   Données : écrit les préférences « infosRemplacant » et « projectionContrastee » (seul module à les écrire) ; clés du
     navigateur PREFIXE_DES_CLES + « -poste » (nom de ce poste) et PREFIXE_DES_CLES + « -rg-rubrique » (rubrique ouverte, le temps de la session).
   Accroches : déclare l'action « erreurs » au registre (coeur/actions.js).
   Pourquoi ainsi : ouvrirReglages reste court : le gabarit est en deux morceaux mis bout à bout (htmlReglagesClasse,
     htmlReglagesPoste), les gestes en deux fonctions (brancherSectionsEtDonnees, brancherReglagesDuPoste). */
import { Raccourcis } from "./raccourcis.js";
import { htmlReglagesClasse, htmlReglagesPoste } from "./reglages-sections.js";
import { ouvrirVisites } from "./visites-guidees.js";
import { Actions } from "../coeur/actions.js";
import { AppliBureau } from "../coeur/appli-bureau.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { Edition, PREFIXE_DES_CLES } from "../coeur/edition.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Licences } from "../coeur/licences.js";
import { toast } from "../coeur/messages.js";
import { MiseAJour } from "../coeur/mises-a-jour.js";
import { ModeLeger } from "../coeur/mode-leger.js";
import { ModeTBI } from "../coeur/mode-tbi.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { importerSauvegarde } from "../coeur/sauvegardes-import.js";
import { Sauvegarde } from "../coeur/sauvegardes.js";
import { Dossier } from "../coeur/stockage.js";
import { Classe } from "../eleves/classe.js";
import { ConfigClasse } from "../journee/configuration-classe.js";
import { EdtReglages } from "../journee/edt-reglages.js";
import { sectionLiens } from "../outils/outils-perso.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";
import { appliquerTheme } from "../themes/themes-de-base.js";
import { Themes } from "../themes/themes-importes.js";

/* la rubrique où va le clavier : Début, Fin, ou la suivante (↓) et la précédente (↑), en boucle */
function rangVoulu(/** @type {string} */ touche, /** @type {number} */ position, /** @type {number} */ nombre) {
  if (touche === "Home") return 0;
  if (touche === "End") return nombre - 1;
  return (position + (touche === "ArrowDown" ? 1 : -1) + nombre) % nombre;
}
/** L'adresse de contact du site glacis-classe.fr (la même que sur le site et dans MARQUE.md). */
const ADRESSE_CONTACT = "contact@glacis-classe.fr";
/** La rubrique « Contact » : l'adresse, un bouton pour la copier et, hors de l'application Windows, un lien qui ouvre la
   messagerie (l'application n'ouvre que des adresses du web, pas « mailto: »). Rappelle ce qu'il faut joindre. */
function htmlContact() {
  const lienMessagerie = AppliBureau.actif
    ? ""
    : html`<a class="btn" id="reglagesContactEcrire" style="text-decoration:none" href="mailto:${ADRESSE_CONTACT}?subject=Glacis">
        ${svg("crayon", "iconeSvg iconeDansTexte")}Écrire un message</a>`;
  return html`<section><h3>Contact</h3>
          <p style="margin:.2rem 0;font-size:1.1rem">Une question, une idée, un problème :
            <b id="reglagesContactAdresse">${ADRESSE_CONTACT}</b></p>
          <div class="ligne"><button class="btn" id="reglagesContactCopier">
            ${svg("dupliquer", "iconeSvg iconeDansTexte")}Copier l'adresse</button>${lienMessagerie}</div>
          <p class="small">Pour signaler un problème : dites ce que vous faisiez et ce qui s'est passé, la version
            (rubrique « Mises à jour, à propos ») et joignez le journal des erreurs (même rubrique,
            « Enregistrer en fichier… »). Jamais de prénom d'élève, de note ni d'information de santé :
            écrivez « un élève ».</p>
        </section>`;
}
/* « Copier l'adresse » : dans le presse-papiers ; si le navigateur refuse, l'adresse reste à lire dans le message */
function brancherContact(/** @type {ElementDePage} */ contenu) {
  const bouton = $("#reglagesContactCopier", contenu);
  if (!bouton) return;
  bouton.onclick = async () => {
    try {
      await navigator.clipboard.writeText(ADRESSE_CONTACT);
      toast("Adresse copiée : collez-la dans votre messagerie (Ctrl+V).");
    } catch {
      toast(html`Copie impossible ici : notez l'adresse <b>${ADRESSE_CONTACT}</b>.`, "warn", 8000);
    }
  };
}
/** « Importer une sauvegarde… » : choisir son dossier, le copier dans celui de la classe, puis proposer de la restaurer. */
function brancherImportDeSauvegarde(/** @type {ElementDePage} */ contenu, /** @type {() => void} */ rendre) {
  $("#reglagesSauvegardeImporter", contenu)?.addEventListener("click", () =>
    elementExige("#reglagesSauvegardeDossier", contenu).click()
  );
  $("#reglagesSauvegardeDossier", contenu)?.addEventListener("change", async evenement => {
    const champ = /** @type {HTMLInputElement} */ (evenement.target),
      choisis = [.../** @type {FileList} */ (champ.files)];
    champ.value = ""; // choisir de nouveau le même dossier doit répondre
    if (choisis.length && (await importerSauvegarde(choisis))) rendre();
  });
}
/* Les gestes des Réglages (rendre : les redessiner). D'abord les sections écrites par d'autres modules et les boutons
   qui touchent aux données (code, remplaçant, sauvegardes), puis les réglages de ce poste : brancherReglagesDuPoste
   range ensuite les sections en rubriques, il passe donc en dernier. */
function brancherSectionsEtDonnees(/** @type {ElementDePage} */ contenu, /** @type {() => void} */ rendre) {
  {
    const boutonEdition = $("#reglagesEdition", contenu);
    if (boutonEdition)
      boutonEdition.onclick = async () => {
        if (
          await Dialogue.confirmer(
            "Utiliser cette page pour votre propre classe ? Elle s'ouvrira en version classe ; les données du remplaçant restent sur cet ordinateur, à part.",
            { ok: "Version classe" }
          )
        )
          Edition.changer(/** @type {string} */ (boutonEdition.dataset.edition));
      };
  }
  // les sections écrites par d'autres modules, puis le contact
  Licences.brancher(/** @type {HTMLDetailsElement} */ (/** @type {unknown} */ ($("#reglagesLicences", contenu))));
  sectionLiens(contenu);
  JournalErreurs.section($("#reglagesErreurs", contenu));
  brancherContact(contenu);
  MiseAJour.section(/** @type {HTMLElement} */ ($("#reglagesMisesAJour", contenu)));
  EdtReglages.section($("#reglagesEmploiDuTemps", contenu), rendre);
  ConfigClasse.section($("#reglagesConfiguration", contenu), rendre);
  elementExige("#reglagesClasse", contenu).onclick = () => Classe.ouvrir();
  elementExige("#reglagesTour", contenu).onclick = () => {
    Panneaux.fermer("reglages");
    ouvrirVisites();
  };
  elementExige("#reglagesCode", contenu).onclick = async () => {
    await Code.definir();
    rendre();
  };
  $("#reglagesCodeSupprimer", contenu)?.addEventListener("click", async () => {
    if (await Dialogue.confirmer("Supprimer le code de protection ?", { ok: "Supprimer" })) {
      Code.supprimer();
      rendre();
    }
  });
  $("#reglagesVerrou", contenu)?.addEventListener("click", () => Code.verrouiller());
  elementExige("#reglagesNotice", contenu).onclick = () => elementExige("#reglagesNoticeEntree", contenu).click();
  elementExige("#reglagesNoticeEntree", contenu).onchange = async evenement => {
    const fichier = /** @type {FileList} */ (/** @type {HTMLInputElement} */ (evenement.target).files)[0];
    if (fichier) {
      await Remplacant.importerNotice(fichier);
      rendre();
    }
  };
  $("#reglagesNoticeApercu", contenu)?.addEventListener("click", () => Remplacant.infos("notice"));
  elementExige("#reglagesMotRemplacant", contenu).onchange = evenement => {
    Prefs.ecrire({ infosRemplacant: /** @type {HTMLInputElement} */ (evenement.target).value });
  };
  $("#reglagesSauvegardeDocuments", contenu)?.addEventListener("change", evenement => {
    Sauvegarde.inclureDocuments(/** @type {HTMLInputElement} */ (evenement.target).checked);
    rendre();
  });
  $("#reglagesSauvegarde", contenu)?.addEventListener("click", async () => {
    if (await Sauvegarde.faire()) {
      toast("Sauvegarde faite.");
      rendre();
    }
  });
  brancherImportDeSauvegarde(contenu, rendre);
  if ($("#reglagesListe", contenu))
    Sauvegarde.liste().then(sauvegardes => {
      const selection = $("#reglagesListe", contenu);
      if (!selection) return;
      sauvegardes.forEach(nomSauvegarde =>
        selection.append(el("option", { value: nomSauvegarde }, html`${Sauvegarde.libelle(nomSauvegarde)}`))
      );
      selection.onchange = () => {
        if (selection.value) Sauvegarde.restaurer(selection.value);
        selection.value = "";
      };
    });
}
/** Branche les réglages de ce poste (thème, affichage, dossier, nom du poste, raccourcis), puis range les sections
 *  en rubriques. */
function brancherReglagesDuPoste(/** @type {ElementDePage} */ contenu, /** @type {() => void} */ rendre) {
  Themes.brancher(contenu, rendre);
  elementExige("#reglagesLeger", contenu).onchange = evenement =>
    ModeLeger.regler(/** @type {HTMLInputElement} */ (evenement.target).checked);
  elementExige("#reglagesModeTableauInteractif", contenu).onchange = evenement =>
    ModeTBI.regler(/** @type {HTMLInputElement} */ (evenement.target).checked);
  elementExige("#reglagesProjection", contenu).onchange = evenement => {
    Prefs.ecrire({ projectionContrastee: /** @type {HTMLInputElement} */ (evenement.target).checked });
    appliquerTheme();
  };
  elementExige("#reglagesDossier", contenu).onclick = async () => {
    if (await Dossier.choisir()) {
      toast(html`Dossier connecté : ${Dossier.nom}`);
      rendre();
    }
  };
  $("#reglagesRecharger", contenu)?.addEventListener("click", () => Dossier.recharger());
  elementExige("#reglagesPoste", contenu).onchange = evenement =>
    localStorage.setItem(
      PREFIXE_DES_CLES + "-poste",
      /** @type {HTMLInputElement} */ (evenement.target).value.trim() || "Ordinateur"
    );
  Raccourcis.brancher(contenu, rendre);
  RubriquesReglages.organiser(contenu);
}
/** Ouvre les Réglages (ou les ferme s'ils sont ouverts), après le code de protection. */
async function ouvrirReglages() {
  if ($("#panneau-reglages")) return Panneaux.fermer("reglages");
  if (!(await Code.exiger("Réglages"))) return;
  Panneaux.basculer("reglages", { titre: "Réglages", icone: "reglages", largeur: 62, h: 46 }, contenu => {
    /** Redessine tout le panneau avec les préférences du moment, puis branche ses gestes. */
    const rendre = () => {
      const preferences = Prefs.lire();
      contenu.innerHTML = html`${htmlReglagesClasse(preferences)}${htmlReglagesPoste(preferences)}`;
      brancherSectionsEtDonnees(contenu, rendre);
      brancherReglagesDuPoste(contenu, rendre);
    };
    rendre();
    contenu._rendre = rendre;
  });
  /* le « ? » dit ce que contient chaque rubrique du sommaire (charte § 14, article 7) */
  const panneau = $("#panneau-reglages");
  if (panneau) Panneaux.aide(panneau, () => RubriquesReglages.bulles());
}

/** Les rubriques des Réglages qui restent ouvertes dans la version en ligne (coeur/en-ligne.js) : les autres ont besoin
   du dossier de la classe et montrent leur aperçu. */
const RUBRIQUES_EN_LIGNE = ["apparence", "aide", "contact"];
/** ---------- Rubriques des Réglages : un sommaire à gauche, une rubrique à la fois ----------
   Chaque section garde son titre (h3) ; elle est rangée dans la rubrique qui cite ce titre.
   Une section inconnue (ajoutée plus tard) va dans « Autres réglages ». La rubrique ouverte
   reste la même quand les Réglages se redessinent ou se rouvrent (le temps de la séance). */
const RubriquesReglages = {
  LISTE: [
    { id: "apparence", nom: "Apparence", icone: "palette", h: ["Thème", "Affichage"] },
    {
      id: "classe",
      nom: "La classe",
      icone: "eleves",
      h: ["Configuration de la classe", "Élèves de la classe", "Emploi du temps et Excel"],
    },
    {
      id: "dossier",
      nom: "Dossier et sauvegardes",
      icone: "dossier",
      h: ["Dossier « Glacis »", "Sauvegardes", "Ce poste"],
    },
    { id: "sites", nom: "Sites internet", icone: "globe", h: ["Sites internet"] },
    { id: "remplacant", nom: "Remplaçant", icone: "personne", h: ["Pour le remplaçant"] },
    { id: "code", nom: "Code de protection", icone: "verrou", h: ["Code de protection"] },
    {
      id: "aide",
      nom: "Aide et raccourcis",
      icone: "aide",
      h: ["Visites guidées", "Télécommande de présentation", "Raccourcis clavier"],
    },
    {
      id: "systeme",
      nom: "Mises à jour, à propos",
      icone: "actualiser",
      h: ["Mises à jour", "Journal des erreurs", "À propos"],
    },
    { id: "contact", nom: "Contact", icone: "message", h: ["Contact"] },
  ],
  /* les rubriques sont serrées : une bulle pour le sommaire (qui dit ce que chacune contient) et une pour les réglages affichés */
  bulles() {
    return [
      {
        sur: ".reglagesNavigation",
        texte:
          "Les rubriques : l'apparence (thème, affichage), la classe, le dossier et les sauvegardes, les sites, " +
          "le remplaçant, le code de protection, l'aide et les raccourcis, les mises à jour, le contact. Une rubrique à la fois.",
      },
      { sur: ".reglagesCorps", texte: "Les réglages de la rubrique choisie dans le sommaire." },
    ];
  },
  /** La rubrique ouverte (retenue le temps de la session ; « Apparence » au départ). */
  courant() {
    try {
      return sessionStorage.getItem(PREFIXE_DES_CLES + "-rg-rubrique") || "apparence";
    } catch {
      return "apparence";
    }
  },
  /** Range les sections dans leurs rubriques et ajoute le sommaire à gauche (clic et flèches du clavier). */
  organiser(/** @type {ElementDePage} */ contenu) {
    const conteneur = contenu.querySelector(".contenuDeReglages");
    if (!conteneur || conteneur.querySelector(".reglagesNavigation")) return;
    const sections = [...conteneur.querySelectorAll(":scope > section")],
      autres = { id: "autres", nom: "Autres réglages", icone: "rouage", h: [] };
    for (const section of sections) {
      const titre = section.querySelector("h3")?.textContent.trim() || "";
      section.dataset.rub = (this.LISTE.find(rubrique => rubrique.h.includes(titre)) || autres).id;
    }
    const rubriques = [...this.LISTE, autres].filter(rubrique =>
      sections.some(section => section.dataset.rub === rubrique.id)
    );
    const nav = el(
      "nav",
      {
        class: "reglagesNavigation",
        "data-tour": "reglages.rubriques",
        "aria-label": "Rubriques des réglages",
        role: "tablist",
        "aria-orientation": "vertical",
      },
      html`${rubriques.map(
        onglet =>
          html`<button type="button" role="tab" class="reglagesRubrique" data-rub="${onglet.id}" id="reglagesRubrique-${onglet.id}" \
          aria-controls="reglagesCorpsPanneau">${svg(onglet.icone)}<span>${onglet.nom}</span></button>`
      )}`
    );
    const corps = el("div", { class: "reglagesCorps", id: "reglagesCorpsPanneau", role: "tabpanel", tabindex: "-1" });
    corps.append(...[...conteneur.childNodes]);
    conteneur.append(nav, corps);
    conteneur.classList.add("reglagesRubriques");
    nav.addEventListener("click", evenement => {
      const bouton = /** @type {Element} */ (evenement.target).closest("[data-rub]");
      if (bouton) this.montrer(contenu, /** @type {string} */ (bouton.dataset.rub), true);
    });
    nav.addEventListener("keydown", evenement => {
      // ↑ ↓ entre les rubriques, comme une liste d'onglets
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(evenement.key)) return;
      const boutons = [...nav.querySelectorAll("[data-rub]")],
        position = boutons.indexOf(/** @type {HTMLElement} */ (document.activeElement));
      const suivant = rangVoulu(evenement.key, position, boutons.length);
      evenement.preventDefault();
      boutons[suivant].focus();
      this.montrer(contenu, /** @type {string} */ (boutons[suivant].dataset.rub));
    });
    this.montrer(
      contenu,
      rubriques.some(rubrique => rubrique.id === this.courant()) ? this.courant() : rubriques[0].id
    );
  },
  /* montrer une rubrique (aussi pour les tests et les liens « voir dans les Réglages ») */
  /** @param {ElementDePage | null} contenu @param {string} id @param {boolean} [clic] */
  montrer(contenu, id, clic) {
    if (!RUBRIQUES_EN_LIGNE.includes(id) && EnLigne.reservee("reglages")) return; // version en ligne : rubrique grisée
    contenu ||= $("#panneau-reglages .panneauCorps");
    if (!contenu) return;
    try {
      sessionStorage.setItem(PREFIXE_DES_CLES + "-rg-rubrique", id);
    } catch {
      // stockage de session inaccessible : la rubrique par défaut s'ouvrira
    }
    contenu.querySelectorAll(".reglagesCorps > section").forEach((/** @type {ElementDePage} */ section) => {
      section.hidden = section.dataset.rub !== id;
    });
    contenu.querySelectorAll(".reglagesNavigation [data-rub]").forEach((/** @type {ElementDePage} */ bouton) => {
      const choisie = bouton.dataset.rub === id;
      bouton.classList.toggle("on", choisie);
      bouton.setAttribute("aria-selected", String(choisie));
      bouton.tabIndex = choisie ? 0 : -1;
    });
    if (clic) contenu.scrollTop = 0;
  },
};

/* ---------- Action de l'assistant : des erreurs notées sur ce poste ----------
   Le journal des erreurs (coeur/journal-erreurs.js) reste dans ce navigateur ; l'assistant signale ce qui est nouveau et
   copie le journal pour le transmettre. Rien n'est envoyé : c'est l'enseignant qui le colle où il veut. */
Actions.declarer({
  id: "erreurs",
  rang: 40,
  nom: "Erreurs à transmettre",
  icone: "aide",
  priorite: 30,
  description:
    "Quand des erreurs ont été notées sur ce poste depuis la dernière copie : copie le journal des erreurs, à coller dans un message.",
  /** Propose l'action quand des erreurs nouvelles sont notées (dossier relié, hors mode remplaçant). */
  quand(contexte) {
    if (!contexte.dossier || contexte.remp) return null;
    const nouvelles = JournalErreurs.nouvelles();
    if (!nouvelles.length) return null;
    const nombre = nouvelles.reduce((total, erreur) => total + (erreur.nombre || 1), 0);
    return {
      cle:
        "erreurs:" +
        /** @type {(typeof nouvelles)[number]} */ (nouvelles.at(-1)).date +
        ":" +
        JournalErreurs.liste().length,
      titre: `${nombre} erreur${nombre > 1 ? "s notées" : " notée"} sur ce poste`,
      bouton: "Copier le journal",
      raison:
        "Une fonction a rencontré un problème. Si un outil ne marche pas comme prévu, le journal copié (date, message, " +
        "sans donnée de la classe) aide à trouver la cause. Réglages › Mises à jour, à propos le montre en entier.",
      gestes: [
        { nom: "Voir le journal", faire: () => ouvrirRubriqueReglages("systeme") },
        { nom: "Enregistrer en fichier", faire: () => JournalErreurs.enregistrer() },
      ],
    };
  },
  /** Copie le journal des erreurs et le marque comme vu. */
  async faire() {
    const nouvelles = JournalErreurs.nouvelles();
    if (!nouvelles.length) return null;
    if (!(await JournalErreurs.copier())) {
      toast(
        "Copie impossible ici : Réglages › Mises à jour, à propos › Journal des erreurs permet de sélectionner le texte.",
        "warn",
        8000
      );
      return null;
    }
    JournalErreurs.marquerVu(nouvelles.at(-1));
    toast("Journal des erreurs copié : collez-le dans un message (Ctrl+V).");
    return {
      texte: `Journal des erreurs copié (${nouvelles.length} ligne${nouvelles.length > 1 ? "s" : ""} nouvelle${nouvelles.length > 1 ? "s" : ""})`,
    };
  },
});

/** Les Réglages ouverts sur une rubrique : retenue pour la session, montrée tout de suite si les Réglages sont déjà
 *  ouverts (Recherche.reglages, l'action « Erreurs à transmettre »).
 *  @param {string} id la rubrique */
async function ouvrirRubriqueReglages(id) {
  if (!$("#panneau-reglages")) await ouvrirReglages();
  RubriquesReglages.montrer(null, id);
}

Crochets.sur("reglages:ouvrir", () => ouvrirReglages());

export { htmlContact, ouvrirReglages, RubriquesReglages, ouvrirRubriqueReglages };
