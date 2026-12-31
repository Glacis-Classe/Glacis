/* =====================================================================
   CODE DE PROTECTION (Réglages, notes, rapports, mode modification du calendrier)
   Le code n'est pas stocké en clair : seule une empreinte (SHA-256) l'est.
   Déverrouillé, il se reverrouille après 30 minutes sans activité.
   =====================================================================
   Couche : socle (coeur/). Emploie les dialogues, les préférences, les écrans protégés inscrits et l'écran « Données
     fermées » ; employé par Réglages, Résultats et tout ce qui est protégé.
   Données : écrit la préférence « codeHash » (empreinte du code), sans attendre les écritures groupées : le seul module
     qui l'écrit. Navigateur : « glacis-verrou »
     et « glacis-nouveau-code », le temps de prévenir les autres fenêtres de Glacis ouvertes sur ce poste.
   Codes faux : voir attente-du-code.js. Le message d'échec ne dit pas comment retirer le code : la marche à suivre est
     dans Réglages › Code de protection.
   Accroches : Cadence (reverrouillage après 30 minutes sans activité) ; annonce « verrou:ferme » (avec les textes que
     l'enseignant écrivait) et « verrou:ouvert ».
   Pourquoi ainsi : verrouiller se fait en trois temps, toujours dans cet ordre. Ce qui s'enregistre en quittant un champ
     est enregistré, tant que le code vaut encore ; le code cesse de valoir ; alors seulement les écrans se ferment ou se
     redessinent. Rien ne peut donc s'écrire, ni se redessiner en clair, pendant la fermeture. Un travail commencé avant (un fichier
     à lire) n'ouvre plus rien ensuite : ses panneaux sont refusés ici, ses questions par dialogue-protege.js. */
import { demarre } from "./application.js";
import { AttenteCode } from "./attente-du-code.js";
import { Cadence } from "./cadence.js";
import { Crochets } from "./crochets.js";
import { Dialogue } from "./dialogues.js";
import { DonneesFermees } from "./donnees-fermees.js";
import { EcransProteges } from "./ecrans-proteges.js";
import { ModeRemplacant, PREFIXE_DES_CLES } from "./edition.js";
import { Empreinte } from "./empreinte.js";
import { toast } from "./messages.js";
import { $ } from "./page.js";
import { Prefs } from "./preferences.js";
import { declarerHeritage } from "./sauvegardes-heritage.js";
import { Dossier, Store } from "./stockage.js";

/** @typedef {import("./ecrans-proteges.js").EcranProtege} EcranProtege */

/** Sans un geste pendant ce temps, le code est redemandé (en ms). */
const DELAI_SANS_GESTE = 30 * 60000;

/** Les clés du navigateur par lesquelles les fenêtres de Glacis ouvertes sur ce poste se préviennent : l'une d'elles se
 *  verrouille ; l'enseignant y choisit, change ou supprime le code (la valeur est la nouvelle empreinte, ou rien). */
const CLE_DU_VERROU = PREFIXE_DES_CLES + "-verrou",
  CLE_DU_NOUVEAU_CODE = PREFIXE_DES_CLES + "-nouveau-code";

/** Ce que l'enseignant doit savoir quand le code choisi, ou son retrait, n'est pas dans le dossier de la classe : plus tard
 *  (dossier absent, écriture refusée), jamais (dossier d'une version plus récente, en lecture seule), ou ailleurs (un autre
 *  ordinateur enregistrait les réglages au même moment, et les siens valent). */
const CODE_PAS_ENREGISTRE = {
    plusTard:
      "Ce code protège déjà Glacis sur cet ordinateur, mais il n'est pas encore dans le dossier de la classe : Glacis l'y " +
      "enregistrera dès que possible.",
    jamais:
      "Ce code ne vaut que jusqu'à la fermeture de Glacis : ce dossier vient d'une version plus récente, rien ne s'y " +
      "enregistre. Mettez Glacis à jour (Réglages › Mises à jour), puis choisissez-le de nouveau.",
    ailleurs:
      "Le code n'est pas enregistré : les réglages viennent d'être modifiés sur un autre ordinateur. Recommencez dans un " +
      "instant.",
  },
  RETRAIT_PAS_ENREGISTRE = {
    plusTard:
      "Le code est supprimé sur cet ordinateur, mais il est encore dans le dossier de la classe : Glacis l'y retirera dès " +
      "que possible.",
    jamais:
      "Le code reviendra à la prochaine ouverture : ce dossier vient d'une version plus récente, rien ne s'y enregistre. " +
      "Mettez Glacis à jour (Réglages › Mises à jour), puis supprimez-le de nouveau.",
    ailleurs:
      "Le code n'est pas supprimé : les réglages viennent d'être modifiés sur un autre ordinateur. Vérifiez-y le code, puis " +
      "recommencez.",
  };

/** Prévient les autres fenêtres de Glacis ouvertes sur ce poste (événement « storage ») ; rien n'en reste dans le navigateur.
 *  @param {string} cle @param {string} valeur */
function prevenirLesAutresFenetres(cle, valeur) {
  try {
    localStorage.setItem(cle, valeur);
    localStorage.removeItem(cle);
  } catch {
    // stockage du navigateur refusé : les autres fenêtres se verrouillent à leurs 30 minutes
  }
}

/** L'ancienne empreinte courte (« f » suivi de 8 chiffres hexadécimaux au plus), que calculait une page sans SHA-256 : elle
 *  sert seulement à vérifier un code enregistré ainsi ; aucune nouvelle empreinte ne prend cette forme.
 *  @param {string} texte */
function empreinteAncienne(texte) {
  let melange = 2166136261;
  for (const caractere of texte) {
    melange ^= caractere.charCodeAt(0);
    melange = Math.imul(melange, 16777619);
  }
  return "f" + (melange >>> 0).toString(16);
}

/** Durée lisible pour le message d'attente : « 45 s », « 2 min ». @param {number} secondes */
function dureeTexte(secondes) {
  return secondes < 60 ? `${secondes} s` : `${Math.ceil(secondes / 60)} min`;
}

/** Le code de protection : defini, definir, supprimer, exiger (demande le code si besoin), permet, verrouiller ;
 *  reverrouillage après 30 minutes. */
const Code = {
  /** Vrai depuis le bon code jusqu'au verrou. */
  ouvert: false,
  /** Le dernier geste de l'enseignant, code donné. */
  derniere: Date.now(),
  /** L'empreinte du code quand les écrans d'ici se sont ouverts ; vide : sans code. */
  _empreinteVue: "",
  /** Vrai le temps d'enregistrer le champ que le verrou fait quitter. */
  _finitLaSaisie: false,
  /** La fermeture des écrans, quand actif() a constaté que le délai est passé. @type {?Promise<void>} */
  _fermeture: null,
  defini() {
    return !!Prefs.lire().codeHash;
  },
  /** Calcule l'empreinte d'un code (pour ne pas garder le code lui-même). @param {string} code */
  empreinte(code) {
    return Empreinte.sha256(PREFIXE_DES_CLES + ":" + code);
  },
  /** Vrai si le code tapé est celui dont l'empreinte est enregistrée. Une empreinte enregistrée ne change jamais : celle
   *  d'une page qui ne savait pas calculer SHA-256 (ancienne forme courte « f… ») se vérifie toujours avec son calcul.
   *  @param {string} code @param {string} [enregistree] l'empreinte gardée dans les préférences */
  async codeJuste(code, enregistree) {
    if (/^f[0-9a-f]{1,8}$/.test(enregistree || ""))
      return empreinteAncienne(PREFIXE_DES_CLES + ":" + code) === enregistree;
    return (await this.empreinte(code)) === enregistree;
  },
  /** Vrai si 30 minutes ont passé sans un geste. L'écart compte dans les deux sens : l'horloge d'un ordinateur remise à
   *  l'heure en arrière ne prolonge pas l'accès. */
  delaiPasse() {
    return Math.abs(Date.now() - this.derniere) > DELAI_SANS_GESTE;
  },
  /** Vrai si le code vient d'être donné (jamais en mode remplaçant : le bon code en fait sortir). Le délai passé, le code
   *  cesse de valoir tout de suite, et les écrans se ferment dès la fin du geste en cours : qui pose la question est
   *  peut-être en train de dessiner ou d'enregistrer. */
  actif() {
    if (ModeRemplacant.actif()) return false;
    if (this._finitLaSaisie) return true;
    if (this.ouvert && this.delaiPasse()) {
      this.ouvert = false;
      this._fermeture = Promise.resolve().then(() => this.verrouiller(false));
    }
    return this.ouvert;
  },
  /** Vrai si un écran protégé peut se montrer ou s'enregistrer maintenant : code donné, ou aucun code choisi. À redemander
   *  après chaque attente (lecture d'un fichier…) entre le code et l'ouverture : le verrou a pu passer entre-temps. */
  permet() {
    return !this.confie() && (!this.defini() || this.actif());
  },
  /** Vrai si la classe est confiée à un remplaçant, sauf le temps d'enregistrer le dernier champ de l'enseignant. */
  confie() {
    return ModeRemplacant.actif() || (ModeRemplacant.sEngage && !this._finitLaSaisie);
  },
  /** Vrai si une fenêtre protégée peut s'ouvrir : pas pendant que Glacis se verrouille, elle se fermerait aussitôt. */
  permetDOuvrir() {
    return this.permet() && !this._finitLaSaisie;
  },
  /** Avant un écran ou un geste réservé à l'enseignant : demande le code s'il y en a un, et refuse tant qu'il est faux.
   *  En mode remplaçant, code ou non, l'écran reste fermé et le dit.
   *  @param {EcranProtege} ecran l'écran, inscrit par declarerEcranProtege
   *  @param {{titre?: string, redemander?: boolean}} [options] titre : ce qu'on ouvre, quand c'est plus précis que le nom de
   *    l'écran ; redemander : même si le code vient d'être donné */
  async exiger(ecran, { titre = ecran.nom, redemander = false } = {}) {
    if (this.confie()) {
      DonneesFermees.dire(titre);
      return false;
    }
    if (!this.defini() || (this.actif() && !redemander)) return true;
    return this.demander(titre);
  },
  /** Demande le code jusqu'à ce qu'il soit juste ; faux si on annule, ou au troisième code faux de suite.
   *  @param {string} raison @param {string} [aide] */
  async demander(raison, aide = "Entrez le code à 4 chiffres.") {
    this.suivreLeCode();
    await this._fermeture; // un verrou qui se ferme fermerait aussi la fenêtre du code
    for (let message = aide; ; message = "Code incorrect, réessayez.") {
      const attente = AttenteCode.restante();
      if (attente) {
        toast(`Trop de codes faux. Réessayez dans ${dureeTexte(attente)}.`, "warn", 8000);
        return false;
      }
      const code = await Dialogue.code(raison, message);
      if (code == null) return false;
      if (!this.defini()) return true; // supprimé entre-temps, dans une autre fenêtre ou sur un autre ordinateur
      if (AttenteCode.restante()) continue; // une autre fenêtre de Glacis vient d'épuiser les essais
      if (await this.codeJuste(code, Prefs.lire().codeHash)) {
        this.ouvrir();
        return true;
      }
      const secondes = AttenteCode.compterUnCodeFaux();
      if (!secondes) continue;
      toast(
        `Code incorrect. Nouvel essai possible dans ${dureeTexte(secondes)}. Code oublié ? La marche à suivre est notée dans Réglages › Code de protection : demandez à la personne qui l'a choisi.`,
        "warn",
        12000
      );
      return false;
    }
  },
  /** Le bon code vient d'être donné, ou choisi. */
  ouvrir() {
    this.ouvert = true;
    this._empreinteVue = Prefs.lire().codeHash || "";
    this.derniere = Date.now();
    AttenteCode.effacer();
    majVerrou();
    Crochets.annoncer("verrou:ouvert");
  },
  /** Fait choisir un nouveau code. */
  async definir() {
    const premier = await Dialogue.code("Nouveau code", "Choisissez 4 chiffres.");
    if (premier == null) return;
    const second = await Dialogue.code("Confirmez le code", "Tapez à nouveau les 4 chiffres.");
    if (second == null) return;
    if (premier !== second) return toast("Les deux codes ne correspondent pas.", "warn");
    await this.enregistrer(
      await this.empreinte(premier),
      "Code enregistré. Il protège les réglages, les notes et les rapports.",
      CODE_PAS_ENREGISTRE
    );
  },
  /** Le code change : ici, dans les autres fenêtres, et tout de suite dans le dossier, sans attendre les écritures groupées.
   *  @param {string | undefined} codeHash undefined : plus de code */
  async poser(codeHash) {
    Prefs.ecrire({ codeHash });
    prevenirLesAutresFenetres(CLE_DU_NOUVEAU_CODE, codeHash || "");
    if (codeHash) this.ouvrir();
    else {
      this.ouvert = false;
      this._empreinteVue = "";
      majVerrou();
    }
    await Store.vider();
  },
  /** Enregistre le code choisi ou supprimé, et ne le dit fait que s'il l'est : l'enseignant ferme souvent Glacis juste après,
   *  et compte sur ce code. Si un autre ordinateur enregistrait les réglages au même moment, Glacis a repris les siens
   *  (reprendreAilleurs) : le changement se pose alors sur ceux-là. Un code qui vient d'y être choisi, lui, n'est pas supprimé
   *  d'ici. @param {string | undefined} codeHash @param {string} fait @param {typeof CODE_PAS_ENREGISTRE} sinon */
  async enregistrer(codeHash, fait, { plusTard, jamais, ailleurs }) {
    const avant = Prefs.lire().codeHash,
      tientBon = () => Prefs.lire().codeHash === codeHash;
    await this.poser(codeHash);
    if (!tientBon() && (codeHash || Prefs.lire().codeHash === avant)) await this.poser(codeHash);
    if (!tientBon()) {
      prevenirLesAutresFenetres(CLE_DU_NOUVEAU_CODE, Prefs.lire().codeHash || ""); // elles suivaient déjà le changement
      toast(ailleurs, "warn", 15000);
    } else if (Store.lectureSeule) toast(jamais, "warn", 15000);
    else if (Store.pasEncoreEcrite("prefs") || (!Store.dir && Dossier.relie())) toast(plusTard, "warn", 12000);
    else toast(fait);
  },
  /** Supprime le code de protection. */
  async supprimer() {
    await this.enregistrer(undefined, "Code supprimé.", RETRAIT_PAS_ENREGISTRE);
  },
  /** Le code a pu être choisi, changé ou supprimé ailleurs : dans une autre fenêtre de Glacis, sur un autre ordinateur, dans
   *  le dossier qu'on vient de relier. S'il y en a un nouveau, il n'a pas été donné ici : la fenêtre se verrouille. */
  suivreLeCode() {
    const empreinte = Prefs.lire().codeHash || "";
    if (empreinte === this._empreinteVue) return;
    const etaitOuvert = !ModeRemplacant.actif() && (!this._empreinteVue || this.actif());
    this._empreinteVue = empreinte;
    this.ouvert = etaitOuvert && this.defini(); // le temps d'enregistrer ce qui s'écrivait ici avant ce code
    if (this.ouvert) {
      this.verrouiller(false);
      if (demarre)
        toast("Cette classe est protégée par un code. Donnez-le pour rouvrir ce qui vient de se fermer.", "warn");
    }
    majVerrou();
  },
  /** Verrouille : tous les écrans protégés se ferment ou se redessinent sans ce qu'ils protègent.
   *  @param {boolean} [avertir] dire que Glacis est verrouillé */
  verrouiller(avertir = true) {
    if (!this.defini()) return;
    const textesGardes = this.fermerLesEcrans();
    if (avertir && !textesGardes) toast("Glacis est verrouillé."); // un texte gardé le dit déjà (preparer/texte-rendu.js)
  },
  /** Ferme les écrans de l'enseignant sans perdre ce qu'il y écrivait : au verrou, et quand la classe passe à un remplaçant,
   *  code ou non. @returns {boolean} vrai si des textes sont gardés pour lui */
  fermerLesEcrans() {
    const champ = this.finirLaSaisie(),
      textes = EcransProteges.textesEnCours();
    this.ouvert = false;
    this._fermeture = null;
    Crochets.annoncer("verrou:ferme", textes);
    EcransProteges.refermerTout();
    majVerrou();
    if (champ?.isConnected && !champ.readOnly) champ.focus({ preventScroll: true });
    return textes.length > 0;
  },
  /** Le bouton « Verrouiller » : cette fenêtre, et les autres fenêtres de Glacis ouvertes sur ce poste. Les 30 minutes, elles,
   *  se comptent dans chacune : celle où l'on travaille ne se ferme pas parce qu'une autre est restée sans rien faire. */
  verrouillerPartout() {
    this.verrouiller();
    prevenirLesAutresFenetres(CLE_DU_VERROU, "1");
  },
  /** Le champ où est le curseur, hors d'une fenêtre de dialogue, s'enregistre comme quand on le quitte. Écrit code donné, son
   *  texte vaut encore ; dans une fenêtre déjà verrouillée, seul un écran ouvert à tous l'enregistre. @returns {?HTMLInputElement} ce champ : il reprend le curseur s'il n'est pas protégé */
  finirLaSaisie() {
    const champ = /** @type {?HTMLInputElement} */ (document.activeElement);
    if (!champ?.matches("input, textarea, select") || champ.closest(".fondDeDialogue")) return null;
    this._finitLaSaisie = !this.defini() || this.ouvert || !!this._fermeture;
    champ.blur();
    this._finitLaSaisie = false;
    return champ;
  },
};

/** Vrai quand le geste en cours visait un écran que le verrou vient de fermer. */
let gestePerdu = false;
/** Ce geste n'a pas d'effet. @param {Event} evenement */
function annulerLeGeste(evenement) {
  evenement.preventDefault();
  evenement.stopImmediatePropagation();
}
/** Un geste, code donné : passé le délai (l'ordinateur sort de veille), il verrouille au lieu de compter comme une
 *  activité ; et il n'a pas d'effet si ce qu'il visait vient de se fermer. @param {Event} evenement */
function compterLeGeste(evenement) {
  gestePerdu = false;
  if (!Code.ouvert) return;
  if (!Code.delaiPasse()) {
    Code.derniere = Date.now();
    return;
  }
  Code.verrouiller(false);
  gestePerdu = !(/** @type {Node} */ (evenement.target).isConnected);
  if (gestePerdu) annulerLeGeste(evenement);
}
// sur la fenêtre, avant tout autre écouteur : aucun ne doit agir sur un écran que le verrou va fermer
for (const typeDeGeste of ["pointerdown", "keydown"]) addEventListener(typeDeGeste, compterLeGeste, true);
/* le doigt qui touchait une fenêtre fermée presserait, en se levant, ce qui se trouvait dessous */
addEventListener("click", evenement => gestePerdu && annulerLeGeste(evenement), true);

/* la fenêtre d'un écran protégé ne s'ouvre jamais sans le code, même au bout d'une lecture commencée avant le verrou */
Crochets.sur("panneau:demande", id => EcransProteges.aLaFenetre(id) && !Code.permetDOuvrir());

/* une autre fenêtre de Glacis vient d'être verrouillée, ou son code a changé (la classe confiée à un remplaçant :
   remplacant/mode-remplacant.js). Une fenêtre déjà verrouillée n'a rien à fermer : ce qui s'y écrit sans le code, dans un
   écran ouvert à tous, reste à l'écran */
addEventListener("storage", ({ key, newValue }) => {
  if (newValue === null) return; // le message effacé
  if (key === CLE_DU_NOUVEAU_CODE) {
    Prefs.apprendre({ codeHash: newValue || undefined });
    Code.suivreLeCode();
  } else if (Code.ouvert && key === CLE_DU_VERROU) Code.verrouiller(false);
});

/* une sauvegarde restaurée ramènerait le code qu'elle contenait, peut-être oublié, ou aucun : celui d'aujourd'hui, que l'enseignant
   vient de donner, reste */
declarerHeritage(Store.chemin("prefs"), restaurees => {
  const { codeHash } = Prefs.lire();
  if (codeHash) restaurees.codeHash = codeHash;
  else delete restaurees.codeHash;
});

/** Met à jour le bouton du verrou (barre de menus) selon l'état du code. */
function majVerrou() {
  const puce = $("#chipVerrou");
  if (!puce) return;
  puce.classList.toggle("hidden", !(Code.defini() && Code.actif()));
}
/* au réveil, un nouveau jour se lit d'abord, et un dossier en réseau peut tarder : le verrou n'attend pas */
Cadence.chaque(30, () => Code.actif(), { sansAttendre: true });

export { Code, majVerrou };
