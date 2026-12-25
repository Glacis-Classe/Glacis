/* Démarrage, le dossier de la classe : la demande d'accès juste après « Commencer », le dossier retenu au départ, la note
   sous « Commencer » et le dialogue quand le dossier n'est pas joignable.
   Couche : haut (demarrage/). Emploie le socle (Dossier, Store, dialogues, messages), la classe de démonstration et le
     mode remplaçant.
   Données : lit le dossier retenu (IndexedDB) et le relie à Store par Dossier.brancher ; n'écrit aucune donnée de la classe.
   Accroches : aucune ; demarrage.js appelle ces fonctions au départ et à « Commencer ».
   Pourquoi ainsi : sorti de demarrage.js pour qu'il reste lisible ; l'attente bornée (Depart.delai) est passée en
     argument, Depart restant dans demarrage.js. */
import { Demonstration } from "../accompagnement/demonstration.js";
import { AppliBureau } from "../coeur/appli-bureau.js";
import { Dialogue } from "../coeur/dialogues.js";
import { DEMO } from "../coeur/edition.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { elementExige, esc } from "../coeur/page.js";
import { DossierRetenu } from "../coeur/stockage-navigateur.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { EditionRemp } from "../remplacant/edition-remplacant.js";

/** L'accès au dossier retenu, demandé une seule fois par ouverture de Glacis. @type {?Promise<void>} */
let demandeEnCours = null;
/** Demande l'accès au dossier retenu, juste après le clic, puis le relie. « Commencer » l'attend avant de demander le
 *  code, et le départ de la classe l'attend aussi : la question n'est posée qu'une fois. Un refus ou un dossier absent
 *  n'arrête rien. @returns {Promise<void>} */
function relierJusteApresLeClic() {
  if (!Store.dir && Dossier.handle) demandeEnCours ??= demanderPuisRelier(Dossier.handle);
  return demandeEnCours || Promise.resolve();
}
/** @param {DossierChoisi} dossier */
async function demanderPuisRelier(dossier) {
  try {
    if ((await dossier.requestPermission({ mode: "readwrite" })) === "granted") await Dossier.brancher(dossier);
  } catch (e) {
    console.warn(e);
    JournalErreurs.rattrapee(e, "démarrage : branchement du dossier");
  }
}
/** Après le démarrage, sans dossier relié : le dossier retenu n'est pas joignable, ou un conseil pour en choisir un. */
function direSiPasDeDossier() {
  if (!Store.dir && Dossier.handle) dossierInaccessible();
  else if (!Store.dir && Dossier.supporte)
    toast(
      EditionRemp.actif
        ? "Astuce : dans Réglages, choisissez un dossier (par exemple « Données » sur votre clé USB) " +
            "pour y garder vos documents et réglages."
        : "Astuce : choisissez le dossier « Glacis » dans Réglages pour enregistrer vos données " +
            "dans un dossier synchronisé par Nuage, ou sur une clé USB.",
      "",
      7000
    );
}
/* le dossier de la classe n'est pas joignable : les données de la classe ne sont pas chargées */
async function dossierInaccessible() {
  const reponse = await Dialogue.ouvrir(
    `<h3>Le dossier « ${esc(Dossier.handle?.name || "Glacis")} » n'est pas accessible</h3>
    <p>Les données de la classe (élèves, appel, cahier journal…) sont rangées dans ce dossier : sans lui, elles ne sont pas chargées.</p>
    <p class="small">Vérifiez que le dossier est joignable (Nuage lancé, clé USB branchée), puis autorisez l'accès. ` +
      `Si vous continuez sans le dossier, ce que vous faites est gardé dans ce navigateur et versé dans le dossier dès qu'il revient.</p>
    <div class="boutonsDialogue"><button class="btn" data-annuler>Continuer sans le dossier</button><button class="btn actionPrincipale" data-ok>Autoriser l'accès</button></div>`,
    (/** @type {HTMLElement} */ boiteDialogue, /** @type {(reponse: boolean) => void} */ fermer) => {
      elementExige("[data-annuler]", boiteDialogue).onclick = () => fermer(false);
      elementExige("[data-ok]", boiteDialogue).onclick = () => fermer(true);
    }
  );
  if (reponse) {
    let accepte = false;
    try {
      accepte =
        (await /** @type {DossierChoisi} */ (Dossier.handle).requestPermission({ mode: "readwrite" })) === "granted" &&
        (await Dossier.brancher(/** @type {DossierChoisi} */ (Dossier.handle)));
    } catch (e) {
      console.warn(e);
      JournalErreurs.rattrapee(e, "démarrage : branchement du dossier");
    }
    if (!accepte) accepte = await Dossier.choisir();
    if (accepte) {
      toast(`Dossier « ${Dossier.nom} » relié : les données de la classe sont chargées.`);
      return;
    }
  }
  toast(
    "Sans le dossier : vos modifications sont gardées dans ce navigateur et seront versées dans le dossier à son retour (Réglages › Dossier).",
    "warn",
    12000
  );
}
/** Au départ, le dossier de la classe : en mémoire pour la démonstration, sinon celui retenu sur ce poste, relié si
 *  le navigateur l'autorise déjà.
 *  @param {import("./demarrage.js").AttenteBornee} delai  L'attente bornée de Depart (demarrage.js). */
async function brancherLeDossierRetenu(delai) {
  if (DEMO) {
    // classe de démonstration : un dossier en mémoire, jamais celui retenu sur ce poste
    try {
      Dossier.retablir({ handle: await Demonstration.dossier() });
      await Dossier.brancher(/** @type {DossierChoisi} */ (Dossier.handle));
    } catch (e) {
      console.warn(e);
      JournalErreurs.rattrapee(e, "démarrage : dossier de démonstration");
    }
  } else if (Dossier.supporte) {
    Dossier.retablir({
      handle:
        (AppliBureau.actif ? await AppliBureau.dossierRetenu() : await delai(DossierRetenu.get("dossier"), 4000)) ||
        null, // application : le chemin retenu sur ce poste
    });
    if (Dossier.handle) {
      try {
        if ((await Dossier.handle.queryPermission({ mode: "readwrite" })) === "granted")
          await Dossier.brancher(Dossier.handle);
      } catch (e) {
        console.warn(e);
        JournalErreurs.rattrapee(e, "démarrage : branchement du dossier");
      }
    }
  }
}
/** La note sous « Commencer » : ce qu'il advient du dossier de la classe. */
function noteDuDossier() {
  if (!Dossier.supporte)
    return (
      "Ce navigateur ne peut pas enregistrer dans un dossier : les données resteront dans le navigateur. " +
      "Pour enregistrer dans un dossier (Nuage, clé USB), ouvrez le logiciel avec Microsoft Edge."
    );
  if (Store.dir) return `Dossier « ${Dossier.nom} » connecté.`;
  if (Dossier.handle)
    return (
      `En cliquant sur « Commencer », autorisez l'accès au dossier « ${Dossier.handle.name} ». ` +
      `Si le navigateur propose « Autoriser à chaque visite », choisissez-le : vous n'aurez plus à le faire.`
    );
  return "";
}

export { relierJusteApresLeClic, direSiPasDeDossier, brancherLeDossierRetenu, noteDuDossier };
