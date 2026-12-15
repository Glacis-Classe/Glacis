/* Réglages : le panneau des Réglages (affichage, dossier, classe, élèves, emploi du temps, code, sauvegardes, sites,
   remplaçant, ce poste, visites, raccourcis, mises à jour, erreurs, à propos), rangé en rubriques (RubriquesReglages),
   l'action « Erreurs à transmettre » de l'assistant et l'ouverture des Réglages sur une rubrique.
   Couche : haut (accompagnement/). Emploie les sections que chaque domaine écrit (Themes, ConfigClasse, EdtReglages,
     MiseAJour, JournalErreurs, sectionLiens, Licences), les raccourcis clavier, les visites guidées et le socle ; employé
     par la recherche, l'assistant, les tutoriels et le démarrage.
   Données : écrit les préférences « infosRemplacant » et « projectionContrastee » (seul module à les écrire) ; clés du
     navigateur MC + « -poste » (nom de ce poste) et MC + « -rg-rubrique » (rubrique ouverte, le temps de la session).
   Accroches : déclare l'action « erreurs » au registre (coeur/actions.js).
   Pourquoi ainsi : ouvrirReglages reste court : le gabarit est en deux morceaux mis bout à bout (htmlReglagesClasse,
     htmlReglagesPoste), les gestes en deux fonctions (brancherSectionsEtDonnees, brancherReglagesDuPoste). */
import { VERSION_APPLI, VERSION_DATE } from "../coeur/version.js";
import { DOSSIER_NOM, Edition, MC } from "../coeur/edition.js";
import { ModeLeger } from "../coeur/mode-leger.js";
import { Crochets } from "../coeur/crochets.js";
import { $, el, esc } from "../coeur/page.js";
import { dateTexte } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { AppliBureau } from "../coeur/appli-bureau.js";
import { ModeTBI } from "../coeur/mode-tbi.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { Prefs } from "../coeur/preferences.js";
import { Actions } from "../coeur/actions.js";
import { Dialogue } from "../coeur/dialogues.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { Sauvegarde } from "../coeur/sauvegardes.js";
import { Licences } from "../coeur/licences.js";
import { MiseAJour } from "../coeur/mises-a-jour.js";
import { appliquerTheme } from "../themes/themes-de-base.js";
import { Themes } from "../themes/themes-importes.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Code } from "../coeur/code-protection.js";
import { sectionLiens } from "../outils/outils-perso.js";
import { ANNEE_CAL, ANNEE_CAL_CONNUE, Calendrier, CALENDRIERS } from "../calendrier/calendrier.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { Classe } from "../eleves/classe.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";
import { ConfigClasse } from "../journee/configuration-classe.js";
import { EditionRemp } from "../remplacant/edition-remplacant.js";
import { EdtReglages } from "../journee/edt-reglages.js";
import { ouvrirVisites } from "./visites-guidees.js";
import { Raccourcis } from "./raccourcis.js";

/* la rubrique où va le clavier : Début, Fin, ou la suivante (↓) et la précédente (↑), en boucle */
function rangVoulu(touche, position, nombre) {
  if (touche === "Home") return 0;
  if (touche === "End") return nombre - 1;
  return (position + (touche === "ArrowDown" ? 1 : -1) + nombre) % nombre;
}
/* Réglages › Affichage : projection contrastée, mode léger, mode TBI (les deux derniers pour ce poste seulement) */
function sectionAffichageHtml(preferences) {
  return (
    `<section data-tour="reglages.affichage"><h3>Affichage</h3>
          <label class="rgProjection"><input type="checkbox" id="rgProjection"${preferences.projectionContrastee ? " checked" : ""}> Projection contrastée</label>
          <p class="small">Renforce les textes et les contours et rend les fonds des fenêtres plus opaques pour le vidéoprojecteur. Le thème choisi est conservé.</p>
          <label class="rgLeger"><input type="checkbox" id="rgLeger"${ModeLeger.actif() ? " checked" : ""}> Mode léger (sur ce poste)</label>
          <p class="small">Pour un PC ancien ou peu puissant : sans flou ni reflets, ombres simplifiées, ` +
    `sans animations. ` +
    `Ce réglage ne concerne que cet ordinateur.${ModeLeger.modeste() ? " <b>Conseillé ici</b> : ce PC semble peu puissant." : ""}</p>
          <label class="rgTbi"><input type="checkbox" id="reglagesModeTbi"${ModeTBI.actif() ? " checked" : ""}> Mode TBI / ENI (sur ce poste)</label>
          <p class="small">Pour un tableau blanc interactif ou un écran numérique interactif : « Écrire » et « Effacer » au début du dock des Tableaux (l'écriture est gardée avec le tableau, ` +
    `comme ses éléments), et une pastille en bas à gauche pour écrire par-dessus les autres écrans (Rituels, ` +
    `applis, documents…). ` +
    `Ce réglage ne concerne que cet ordinateur.${ModeTBI.tactile() && !ModeTBI.actif() ? " <b>Écran tactile détecté</b> sur ce poste." : ""}</p>
        </section>`
  );
}
/* l'aide sous le dossier : quel dossier choisir (remplaçant ou classe), ou pourquoi ce navigateur ne le peut pas */
function aideDuDossierTexte() {
  if (!Dossier.supporte)
    return (
      "Ce navigateur ne permet pas d'enregistrer dans un dossier. " +
      "Utilisez Microsoft Edge, ou dans Brave activez « native file system API » dans brave://flags puis redémarrez."
    );
  if (EditionRemp.actif)
    return (
      "Choisissez un dossier pour vos documents et réglages, par exemple « Données » sur votre clé USB. " +
      "Ils y sont rangés, et seulement là."
    );
  return (
    "Choisissez le dossier « Glacis » qui contient ce logiciel, par exemple synchronisé par Nuage ou sur une clé USB. " +
    "Les données de la classe y sont rangées, et seulement là : le navigateur n'en garde pas de copie."
  );
}
/* Réglages › Dossier : l'état du dossier de la classe, le choisir ou le recharger */
function sectionDossierHtml() {
  return `<section><h3>Dossier « Glacis »</h3>
          <div class="ligne"><span class="etatDossier${Store.dir ? " ok" : ""}">${Store.dir ? "Connecté : " + esc(Dossier.nom) : "Non connecté"}</span>
            <button class="btn" id="rgDossier">${svg("dossier")} ${Store.dir ? "Changer de dossier" : "Choisir le dossier"}</button>
            ${Store.dir ? `<button class="btn" id="rgRecharger">Recharger depuis le dossier</button>` : ""}</div>
          <p class="small">${aideDuDossierTexte()}</p>
        </section>`;
}
/* Réglages › Code de protection : ce qu'il protège, et comment le retirer en cas d'oubli */
function sectionCodeHtml() {
  const aideDuCode = Code.defini()
    ? "Un code protège les réglages, les notes, les rapports et la modification du calendrier. " +
      "Il se reverrouille après 30 minutes sans activité. Notez quelque part ce qui suit, au cas où vous l'oublieriez : " +
      "le code se retire depuis l'ordinateur, en ouvrant le fichier « " +
      DOSSIER_NOM +
      "/reglages/preferences.json » et en effaçant la ligne « codeHash »."
    : "Aucun code : tout le monde peut ouvrir les réglages, les notes et les rapports.";
  const boutonsDuCodeHtml = Code.defini()
    ? `<button class="btn" id="rgCodeX">Supprimer le code</button>` +
      `<button class="btn" id="rgLock">${svg("verrou", "iconeSvg iconeDansTexte")}Verrouiller maintenant</button>`
    : "";
  return `<section><h3>Code de protection</h3>
          <p class="small" style="margin-top:0">${aideDuCode}</p>
          <div class="ligne"><button class="btn" id="rgCode">${Code.defini() ? "Changer le code" : "Définir un code"}</button>${boutonsDuCodeHtml}</div>
        </section>`;
}
/* les sauvegardes, dossier relié : la dernière, les documents inclus ou non, sauvegarder ou restaurer */
function sauvegardesDuDossierHtml(preferences) {
  const derniereHtml = preferences.derniereSauvegarde
    ? ` Dernière : ${dateTexte(new Date(preferences.derniereSauvegarde))}.`
    : "";
  return (
    `<p class="small" style="margin-top:0">Copie automatique de vos données chaque vendredi ` +
    `(et au moins une fois par semaine) dans « sauvegardes ». Les 8 dernières sont gardées.${derniereHtml}</p>
            ${htmlDocumentsSauvegardes()}
            <div class="ligne"><button class="btn" id="rgSauv">Sauvegarder maintenant</button>` +
    `<select id="rgListe"><option value="">Restaurer une sauvegarde…</option></select></div>`
  );
}
/* Réglages › Sauvegardes : la dernière, les documents inclus ou non, sauvegarder ou restaurer (avec un dossier) */
function sectionSauvegardesHtml(preferences) {
  return `<section><h3>Sauvegardes</h3>
          ${Store.dir ? sauvegardesDuDossierHtml(preferences) : `<p class="small">Connectez le dossier « ${DOSSIER_NOM} » pour activer les sauvegardes.</p>`}
        </section>`;
}
/* Réglages › Pour le remplaçant : le mot de l'enseignant et la notice Word de la classe */
function sectionRemplacantHtml(preferences, notice) {
  const laNoticeHtml = notice
    ? `Notice : ${esc(notice.nom)} (${dateTexte(new Date(notice.date))})`
    : "Votre notice Word, affichée dans l'onglet « Notice de la classe ».";
  return (
    `<section><h3>Pour le remplaçant</h3>
          <p class="small" style="margin-top:0">Affiché quand quelqu'un choisit « Je suis remplaçant·e » au démarrage : habitudes de la classe, élèves à besoins particuliers, contacts utiles…</p>
          <textarea id="rgRemp" rows="4" placeholder="Le mot de l'enseignant (court) : affiché en premier." ` +
    `style="width:100%;font-size:1rem;padding:.4rem .6rem;border:2px solid var(--line);border-radius:.6rem">${esc(preferences.infosRemplacant || "")}</textarea>
          <div class="ligne" style="margin-top:.5rem"><button class="btn" id="rgNotice">${svg("fichier")} ${notice ? "Remplacer la notice (.docx)…" : "Importer la notice (.docx)…"}</button>
            <span class="small">${laNoticeHtml}</span>
            ${notice ? `<button class="btn" id="rgNoticeV">Aperçu</button>` : ""}<input type="file" id="rgNoticeIn" accept=".docx" class="hidden"></div>
        </section>`
  );
}
/* l'édition de la page (hors application Windows) : en version remplaçant, de quoi l'utiliser pour sa classe */
function editionHtml() {
  if (AppliBureau.actif) return "";
  if (EditionRemp.actif)
    return (
      `<div class="ligne"><span class="small">Cette page est en <b>version remplaçant</b> : sans données de classe, ` +
      `vos réglages restent à part.</span><button class="btn" id="rgEdition" data-e="classe">Utiliser pour ma propre classe</button></div>`
    );
  return `<div class="ligne"><span class="small">La même page sert aussi aux remplaçants : « Je suis remplaçant·e », sur l'accueil.</span></div>`;
}
/* Réglages › À propos : auteur, licence, marque, version, calendrier, édition, crédits des composants */
function sectionAProposHtml() {
  const creditsDeLAppliHtml = AppliBureau.creditsHtml();
  const numeroHtml = MiseAJour.libelle(VERSION_APPLI) !== VERSION_APPLI ? ` (n° ${esc(VERSION_APPLI)})` : "";
  const calendrierAVenirHtml = ANNEE_CAL_CONNUE
    ? ""
    : ` (le calendrier ${esc(ANNEE_CAL)} n'est pas encore intégré : une mise à jour l'apportera)`;
  return (
    `<section><h3>À propos</h3>
          <p style="margin:.2rem 0;font-size:1.1rem"><b>Glacis™ – Ma classe</b> a été conçu et créé par <b>Franck VARAULT</b>.</p>
          <p class="small">© 2026 Franck VARAULT. ` +
    `Logiciel libre sous licence <b>GNU GPL version 3 ou ultérieure</b> : chacun peut l'utiliser, l'étudier, ` +
    `le modifier et le redistribuer, ` +
    `à condition de garder le nom de l'auteur et de partager ses modifications sous la même licence. ` +
    `Fourni sans aucune garantie. Documentation et contenus : licence CC BY-SA 4.0.</p>
          <p class="small"><b>Glacis™</b> est une marque déposée de Franck VARAULT (INPI, n° 5323435). ` +
    `La licence ne donne aucun droit sur ce nom ni sur l'icône de Glacis : une version modifiée porte un autre nom et une autre icône, ` +
    `et garde ici la mention de l'auteur (termes additionnels de l'article 7 de la licence, ` +
    `fichier MARQUE.md du code source).</p>
          <p class="small">Version ${esc(MiseAJour.libelle(VERSION_APPLI))}${numeroHtml} (${VERSION_DATE}) · ` +
    `calendrier ${esc(Calendrier.data().annee || "")} zone B, jours fériés d'Alsace-Moselle inclus${calendrierAVenirHtml} ` +
    `; années connues : ${Object.keys(CALENDRIERS).join(", ")}.</p>
          ${editionHtml()}
          <p class="small">Police cursive Marelle © Ministère de l'Éducation nationale, L. Bourcellier, J. ` +
    `Fabreguettes et R. Wagner, sous licence SIL Open Font License 1.1. ` +
    `Police de lecture Glacis Lecture : version réduite et renommée de la police Andika © SIL International (SIL Open Font License 1.1). ` +
    `Lecteur PDF : pdf.js (Mozilla, licence Apache 2.0). Cartes : Natural Earth (domaine public), world-atlas, ` +
    `d3-geo, d3-array et topojson-client (Mike Bostock, ISC), datamaps (Mark DiMarco, ` +
    `MIT) ; contient des informations issues de world-countries, ` +
    `disponibles sous la licence Open Database License (ODbL) 1.0. Banque d'images : OpenMoji (CC BY-SA 4.0). ` +
    `Chiffres des pièces et billets : tracés de la police Glacis Lecture (OFL 1.1).${creditsDeLAppliHtml}</p>
          <details id="reglagesLicences">` +
    `<summary class="small">Licences des composants (textes complets)</summary>` +
    `<pre class="small" style="white-space:pre-wrap;max-height:24rem;overflow:auto;margin:.4rem 0 0"></pre>` +
    `</details></section>`
  );
}
/* Le contenu des Réglages, en deux morceaux mis bout à bout : la classe (thème, affichage, dossier, configuration, élèves,
   emploi du temps, code, sauvegardes), puis le poste et l'aide (sites, remplaçant, ce poste, visites, raccourcis, mises à
   jour, erreurs, à propos). */
function htmlReglagesClasse(preferences) {
  return (
    `<div class="rg">
        ${Themes.html(preferences)}
        ${sectionAffichageHtml(preferences)}
        ${sectionDossierHtml()}
        <section><h3>Configuration de la classe</h3><div id="rgConf"></div></section>
        <section><h3>Élèves de la classe</h3>
          <div class="ligne">` +
    `<button class="btn" id="rgClasse">${svg("eleves")} Modifier la liste des élèves…</button>` +
    `<span class="small">${eleves().length} élèves : ajouter, renommer, changer l'ordre, retirer, ` +
    `tirage au sort et métiers.</span></div>
        </section>
        <section><h3>Emploi du temps et Excel</h3><div id="reglagesEmploiDuTemps"></div></section>
        ${sectionCodeHtml()}
        ${sectionSauvegardesHtml(preferences)}
        `
  );
}
/* La case « Inclure les documents » des sauvegardes : décochée au départ, car les documents (PDF, Word, images,
   classeurs) pèsent bien plus lourd que les données et huit sauvegardes sont gardées. */
function htmlDocumentsSauvegardes() {
  const inclus = Sauvegarde.documentsInclus();
  const reste = inclus
    ? "Les documents de l'enseignant y sont aussi copiés."
    : `Pour garder aussi les documents, cochez la case ou copiez le dossier « ${DOSSIER_NOM} ».`;
  return (
    `<p class="small">Les résultats, les préparations et les tableaux enregistrés sont toujours inclus. ${reste}</p>
            <label class="rgSauvDocs">` +
    `<input type="checkbox" id="rgSauvDocs"${inclus ? " checked" : ""}> Inclure les documents (PDF, Word, images, ` +
    `classeurs Excel) : sauvegardes bien plus lourdes</label>`
  );
}
/** Le second morceau des Réglages : sites, remplaçant, ce poste, aide, mises à jour, erreurs, à propos. */
function htmlReglagesPoste(preferences) {
  const notice = preferences.notice;
  return (
    `<section><h3>Sites internet</h3><div id="rgLiens"></div></section>
        ${sectionRemplacantHtml(preferences, notice)}
        <section><h3>Ce poste</h3>
          <div class="ligne"><input type="text" id="rgPoste" value="${esc(Dossier.poste())}">` +
    `<span class="small">Nom de cet ordinateur. ` +
    `Si « Glacis » est ouvert en même temps sur un autre ordinateur avec le même dossier, ` +
    `celui-ci prévient : « Glacis est peut-être ouvert sur … » (pour éviter les doublons dans le dossier synchronisé).</span>` +
    `</div>
        </section>
        <section><h3>Visites guidées</h3>
          <div class="ligne">` +
    `<button class="btn" id="rgTour">${svg("lectureMedia", "iconeSvg iconeDansTexte")}Voir les visites guidées</button>` +
    `<span class="small">Les mêmes que dans le mode remplaçant : un pointeur animé présente chaque fonction.</span>` +
    `</div>
        </section>
        <section><h3>Télécommande de présentation</h3>
          <p class="small" style="margin-top:0">Touche « suivant » : passer à l'activité suivante, ` +
    `tourner la page d'un PDF, carte suivante en Flash Maths, tirage au sort (panneau Élèves ouvert). ` +
    `Touche « précédent » : revenir en arrière.</p>
        </section>
        <section><h3>Raccourcis clavier</h3>
          ${Raccourcis.aide()}
        </section>
        <section><h3>Mises à jour</h3><div id="reglagesMisesAJour"></div></section>
        <section><h3>Journal des erreurs</h3><div id="rgErr"></div></section>
        ${sectionAProposHtml()}
        ${htmlContact()}</div>`
  );
}
/** L'adresse de contact du site glacis-classe.fr (la même que sur le site et dans MARQUE.md). */
const ADRESSE_CONTACT = "contact@glacis-classe.fr";
/* La rubrique « Contact » : l'adresse, un bouton pour la copier et, hors de l'application Windows, un lien qui ouvre la
   messagerie (l'application n'ouvre que des adresses du web, pas « mailto: »). Rappelle ce qu'il faut joindre. */
function htmlContact() {
  const lienMessagerie = AppliBureau.actif
    ? ""
    : `<a class="btn" id="rgContactEcrire" style="text-decoration:none" href="mailto:${ADRESSE_CONTACT}?subject=Glacis">
        ${svg("crayon", "iconeSvg iconeDansTexte")}Écrire un message</a>`;
  return `<section><h3>Contact</h3>
          <p style="margin:.2rem 0;font-size:1.1rem">Une question, une idée, un problème :
            <b id="rgContactAdresse">${ADRESSE_CONTACT}</b></p>
          <div class="ligne"><button class="btn" id="rgContactCopier">
            ${svg("dupliquer", "iconeSvg iconeDansTexte")}Copier l'adresse</button>${lienMessagerie}</div>
          <p class="small">Pour signaler un problème : dites ce que vous faisiez et ce qui s'est passé, la version
            (rubrique « Mises à jour, à propos ») et joignez le journal des erreurs (même rubrique,
            « Enregistrer en fichier… »). Jamais de prénom d'élève, de note ni d'information de santé :
            écrivez « un élève ».</p>
        </section>`;
}
/* « Copier l'adresse » : dans le presse-papiers ; si le navigateur refuse, l'adresse reste à lire dans le message */
function brancherContact(contenu) {
  const bouton = $("#rgContactCopier", contenu);
  if (!bouton) return;
  bouton.onclick = async () => {
    try {
      await navigator.clipboard.writeText(ADRESSE_CONTACT);
      toast("Adresse copiée : collez-la dans votre messagerie (Ctrl+V).");
    } catch {
      toast(`Copie impossible ici : notez l'adresse <b>${ADRESSE_CONTACT}</b>.`, "warn", 8000);
    }
  };
}
/* Les gestes des Réglages (rendre : les redessiner). D'abord les sections écrites par d'autres modules et les boutons
   qui touchent aux données (code, remplaçant, sauvegardes), puis les réglages de ce poste : brancherReglagesDuPoste
   range ensuite les sections en rubriques, il passe donc en dernier. */
function brancherSectionsEtDonnees(contenu, rendre) {
  {
    const boutonEdition = $("#rgEdition", contenu);
    if (boutonEdition)
      boutonEdition.onclick = async () => {
        if (
          await Dialogue.confirmer(
            "Utiliser cette page pour votre propre classe ? Elle s'ouvrira en version classe ; les données du remplaçant restent sur cet ordinateur, à part.",
            { ok: "Version classe" }
          )
        )
          Edition.changer(boutonEdition.dataset.e);
      };
  }
  // les sections écrites par d'autres modules, puis le contact
  Licences.brancher($("#reglagesLicences", contenu));
  sectionLiens(contenu);
  JournalErreurs.section($("#rgErr", contenu));
  brancherContact(contenu);
  MiseAJour.section($("#reglagesMisesAJour", contenu));
  EdtReglages.section($("#reglagesEmploiDuTemps", contenu), rendre);
  ConfigClasse.section($("#rgConf", contenu), rendre);
  $("#rgClasse", contenu).onclick = () => Classe.ouvrir();
  $("#rgTour", contenu).onclick = () => {
    Panneaux.fermer("reglages");
    ouvrirVisites();
  };
  $("#rgCode", contenu).onclick = async () => {
    await Code.definir();
    rendre();
  };
  $("#rgCodeX", contenu)?.addEventListener("click", async () => {
    if (await Dialogue.confirmer("Supprimer le code de protection ?", { ok: "Supprimer" })) {
      Code.supprimer();
      rendre();
    }
  });
  $("#rgLock", contenu)?.addEventListener("click", () => Code.verrouiller());
  $("#rgNotice", contenu).onclick = () => $("#rgNoticeIn", contenu).click();
  $("#rgNoticeIn", contenu).onchange = async evenement => {
    const fichier = evenement.target.files[0];
    if (fichier) {
      await Remplacant.importerNotice(fichier);
      rendre();
    }
  };
  $("#rgNoticeV", contenu)?.addEventListener("click", () => Remplacant.infos("notice"));
  $("#rgRemp", contenu).onchange = evenement => {
    Prefs.ecrire({ infosRemplacant: evenement.target.value });
  };
  $("#rgSauvDocs", contenu)?.addEventListener("change", evenement => {
    Sauvegarde.inclureDocuments(evenement.target.checked);
    rendre();
  });
  $("#rgSauv", contenu)?.addEventListener("click", async () => {
    if (await Sauvegarde.faire()) {
      toast("Sauvegarde faite.");
      rendre();
    }
  });
  if ($("#rgListe", contenu))
    Sauvegarde.liste().then(sauvegardes => {
      const selection = $("#rgListe", contenu);
      if (!selection) return;
      sauvegardes.forEach(nomSauvegarde =>
        selection.append(el("option", { value: nomSauvegarde }, esc(Sauvegarde.libelle(nomSauvegarde))))
      );
      selection.onchange = () => {
        if (selection.value) Sauvegarde.restaurer(selection.value);
        selection.value = "";
      };
    });
}
/** Branche les réglages de ce poste (thème, affichage, dossier, nom du poste, raccourcis), puis range les sections
 *  en rubriques. */
function brancherReglagesDuPoste(contenu, rendre) {
  Themes.brancher(contenu, rendre);
  $("#rgLeger", contenu).onchange = evenement => ModeLeger.regler(evenement.target.checked);
  $("#reglagesModeTbi", contenu).onchange = evenement => ModeTBI.regler(evenement.target.checked);
  $("#rgProjection", contenu).onchange = evenement => {
    Prefs.ecrire({ projectionContrastee: evenement.target.checked });
    appliquerTheme();
  };
  $("#rgDossier", contenu).onclick = async () => {
    if (await Dossier.choisir()) {
      toast("Dossier connecté : " + esc(Dossier.nom));
      rendre();
    }
  };
  $("#rgRecharger", contenu)?.addEventListener("click", () => Dossier.recharger());
  $("#rgPoste", contenu).onchange = evenement =>
    localStorage.setItem(MC + "-poste", evenement.target.value.trim() || "Ordinateur");
  Raccourcis.brancher(contenu, rendre);
  RubriquesReglages.organiser(contenu);
}
/** Ouvre les Réglages (ou les ferme s'ils sont ouverts), après le code de protection. */
async function ouvrirReglages() {
  if ($("#p-reglages")) return Panneaux.fermer("reglages");
  if (!(await Code.exiger("Réglages"))) return;
  Panneaux.basculer("reglages", { titre: "Réglages", icone: "reglages", largeur: 62, h: 46 }, contenu => {
    /** Redessine tout le panneau avec les préférences du moment, puis branche ses gestes. */
    const rendre = () => {
      const preferences = Prefs.lire();
      contenu.innerHTML = htmlReglagesClasse(preferences) + htmlReglagesPoste(preferences);
      brancherSectionsEtDonnees(contenu, rendre);
      brancherReglagesDuPoste(contenu, rendre);
    };
    rendre();
    contenu._rendre = rendre;
  });
  /* le « ? » dit ce que contient chaque rubrique du sommaire (charte § 14, article 7) */
  const panneau = $("#p-reglages");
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
        sur: ".rgNav",
        texte:
          "Les rubriques : l'apparence (thème, affichage), la classe, le dossier et les sauvegardes, les sites, " +
          "le remplaçant, le code de protection, l'aide et les raccourcis, les mises à jour, le contact. Une rubrique à la fois.",
      },
      { sur: ".rgCorps", texte: "Les réglages de la rubrique choisie dans le sommaire." },
    ];
  },
  /** La rubrique ouverte (retenue le temps de la session ; « Apparence » au départ). */
  courant() {
    try {
      return sessionStorage.getItem(MC + "-rg-rubrique") || "apparence";
    } catch {
      return "apparence";
    }
  },
  /** Range les sections dans leurs rubriques et ajoute le sommaire à gauche (clic et flèches du clavier). */
  organiser(contenu) {
    const conteneur = contenu.querySelector(".rg");
    if (!conteneur || conteneur.querySelector(".rgNav")) return;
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
        class: "rgNav",
        "data-tour": "reglages.rubriques",
        "aria-label": "Rubriques des réglages",
        role: "tablist",
        "aria-orientation": "vertical",
      },
      rubriques
        .map(
          onglet =>
            `<button type="button" role="tab" class="rgRub" data-rub="${onglet.id}" id="rgRub-${onglet.id}" aria-controls="rgCorps">${svg(onglet.icone)}<span>${esc(onglet.nom)}</span></button>`
        )
        .join("")
    );
    const corps = el("div", { class: "rgCorps", id: "rgCorps", role: "tabpanel", tabindex: "-1" });
    corps.append(...[...conteneur.childNodes]);
    conteneur.append(nav, corps);
    conteneur.classList.add("rgRubriques");
    nav.addEventListener("click", evenement => {
      const bouton = evenement.target.closest("[data-rub]");
      if (bouton) this.montrer(contenu, bouton.dataset.rub, true);
    });
    nav.addEventListener("keydown", evenement => {
      // ↑ ↓ entre les rubriques, comme une liste d'onglets
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(evenement.key)) return;
      const boutons = [...nav.querySelectorAll("[data-rub]")],
        position = boutons.indexOf(document.activeElement);
      const suivant = rangVoulu(evenement.key, position, boutons.length);
      evenement.preventDefault();
      boutons[suivant].focus();
      this.montrer(contenu, boutons[suivant].dataset.rub);
    });
    this.montrer(
      contenu,
      rubriques.some(rubrique => rubrique.id === this.courant()) ? this.courant() : rubriques[0].id
    );
  },
  /* montrer une rubrique (aussi pour les tests et les liens « voir dans les Réglages ») */
  montrer(contenu, id, clic) {
    if (!RUBRIQUES_EN_LIGNE.includes(id) && EnLigne.reservee("reglages")) return; // version en ligne : rubrique grisée
    contenu ||= $("#p-reglages .pbody");
    if (!contenu) return;
    try {
      sessionStorage.setItem(MC + "-rg-rubrique", id);
    } catch {}
    contenu.querySelectorAll(".rgCorps > section").forEach(section => {
      section.hidden = section.dataset.rub !== id;
    });
    contenu.querySelectorAll(".rgNav [data-rub]").forEach(bouton => {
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
      cle: "erreurs:" + nouvelles.at(-1).date + ":" + JournalErreurs.liste().length,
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
function ouvrirRubriqueReglages(id) {
  try {
    sessionStorage.setItem(MC + "-rg-rubrique", id);
  } catch {}
  if ($("#p-reglages")) RubriquesReglages.montrer(null, id);
  else ouvrirReglages();
}

Crochets.sur("reglages:ouvrir", () => ouvrirReglages());

export { ouvrirReglages, RubriquesReglages, ouvrirRubriqueReglages };
