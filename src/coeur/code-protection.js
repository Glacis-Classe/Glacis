/* =====================================================================
   CODE DE PROTECTION (Réglages, notes, rapports, mode modification du calendrier)
   Le code n'est pas stocké en clair : seule une empreinte (SHA-256) l'est.
   Déverrouillé, il se reverrouille après 30 minutes sans activité.
   =====================================================================
   Couche : socle (coeur/). Emploie les dialogues, les panneaux, les préférences et l'écran « Données fermées » ; employé par Réglages, Résultats et
     tout ce qui est protégé.
   Données : écrit la préférence « codeHash » (empreinte du code) : le seul module qui l'écrit ; garde dans le navigateur
     le nombre de séries de codes faux et la fin de l'attente (clé PREFIXE_DES_CLES + "-code-attente").
   Codes faux (audit de sécurité) : après 3 codes faux de suite, il faut attendre avant de réessayer, de plus en
     plus longtemps (30 s, 1 min, 2 min… jusqu'à 15 min) ; l'attente tient même si la page est rechargée. Le message
     d'échec ne dit plus comment retirer le code : la marche à suivre est dans Réglages › Code de protection.
   Accroches : Cadence (reverrouillage après 30 minutes sans activité). */
import { Cadence } from "./cadence.js";
import { Dialogue } from "./dialogues.js";
import { DonneesFermees } from "./donnees-fermees.js";
import { ModeRemplacant, PREFIXE_DES_CLES } from "./edition.js";
import { Empreinte } from "./empreinte.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";
import { $ } from "./page.js";
import { Panneaux } from "./panneaux.js";
import { Prefs } from "./preferences.js";
import { rendreVueActuelle, vueProtegee } from "./vues.js";

/** Attente après des codes faux : `series` (séries de 3 codes faux de suite) et `jusqua` (fin de l'attente, en ms). */
const AttenteCode = {
  cle: PREFIXE_DES_CLES + "-code-attente",
  /** L'attente gardée dans le navigateur ; aucune (0 et 0) si la clé manque ou n'a pas la bonne forme. */
  lire() {
    try {
      const lue = JSON.parse(localStorage.getItem(this.cle) || "null");
      return lue && Number.isFinite(lue.series) && Number.isFinite(lue.jusqua) ? lue : { series: 0, jusqua: 0 };
    } catch (e) {
      JournalErreurs.rattrapee(e, "attente du code");
      return { series: 0, jusqua: 0 };
    }
  },
  /** Secondes à attendre encore avant de pouvoir taper un code (0 : on peut). */
  restante() {
    return Math.max(0, Math.ceil((this.lire().jusqua - Date.now()) / 1000));
  },
  /** Une série de 3 codes faux de plus : l'attente double à chaque série, de 30 s à 15 min au plus. */
  echec() {
    const series = this.lire().series + 1;
    const secondes = Math.min(30 * 2 ** (series - 1), 15 * 60);
    this.ecrire({ series, jusqua: Date.now() + secondes * 1000 });
    return secondes;
  },
  /** Le bon code efface l'attente. */
  effacer() {
    this.ecrire(null);
  },
  /** Garde l'attente dans le navigateur (null : la retire) ; un navigateur qui refuse l'écriture n'arrête rien.
   *  @param {?object} valeur */
  ecrire(valeur) {
    try {
      if (valeur) localStorage.setItem(this.cle, JSON.stringify(valeur));
      else localStorage.removeItem(this.cle);
    } catch (e) {
      JournalErreurs.rattrapee(e, "attente du code");
    }
  },
};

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

/** Le code de protection : defini, definir, supprimer, exiger (demande le code si besoin), verrouiller ; reverrouillage après 30 minutes. */
const Code = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {{ouvert?: boolean}} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  ouvert: false,
  derniere: Date.now(),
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
  /** Vrai si le code vient d'être donné (jamais en mode remplaçant : le bon code en fait sortir). */
  actif() {
    if (ModeRemplacant.actif()) return false;
    if (this.ouvert && Date.now() - this.derniere > 30 * 60000) this.verrouiller(false);
    return this.ouvert;
  },
  /** Avant un écran ou un geste réservé à l'enseignant : demande le code s'il y en a un, et refuse tant qu'il est faux.
   *  En mode remplaçant, code ou non, l'écran reste fermé et le dit. @param {string} [raison] ce qu'on ouvre */
  async exiger(raison = "Code de protection") {
    if (ModeRemplacant.actif()) {
      DonneesFermees.dire(raison);
      return false;
    }
    if (!this.defini() || this.actif()) return true;
    return this.demander(raison);
  },
  /** Demande le code, trois essais au plus ; vrai s'il est juste. @param {string} raison @param {string} [aide] */
  async demander(raison, aide = "Entrez le code à 4 chiffres.") {
    const attente = AttenteCode.restante();
    if (attente) {
      toast(`Trop de codes faux. Réessayez dans ${dureeTexte(attente)}.`, "warn", 8000);
      return false;
    }
    for (let essai = 0; essai < 3; essai++) {
      const code = await Dialogue.code(raison, essai ? "Code incorrect, réessayez." : aide);
      if (code == null) return false;
      if (await this.codeJuste(code, Prefs.lire().codeHash)) {
        this.ouvert = true;
        this.derniere = Date.now();
        AttenteCode.effacer();
        majVerrou();
        return true;
      }
    }
    const secondes = AttenteCode.echec();
    toast(
      `Code incorrect. Nouvel essai possible dans ${dureeTexte(secondes)}. Code oublié ? La marche à suivre est notée dans Réglages › Code de protection : demandez à la personne qui l'a choisi.`,
      "warn",
      12000
    );
    return false;
  },
  /** Fait choisir un nouveau code. */
  async definir() {
    const premier = await Dialogue.code("Nouveau code", "Choisissez 4 chiffres.");
    if (premier == null) return;
    const second = await Dialogue.code("Confirmez le code", "Tapez à nouveau les 4 chiffres.");
    if (second == null) return;
    if (premier !== second) return toast("Les deux codes ne correspondent pas.", "warn");
    Prefs.ecrire({ codeHash: await this.empreinte(premier) });
    this.ouvert = true;
    this.derniere = Date.now();
    majVerrou();
    toast("Code enregistré. Il protège les réglages, les notes et les rapports.");
  },
  /** Supprime le code de protection. */
  supprimer() {
    Prefs.ecrire({ codeHash: undefined });
    this.ouvert = false;
    majVerrou();
    toast("Code supprimé.");
  },
  /** Verrouille les écrans protégés. */
  verrouiller(avertir = true) {
    this.ouvert = false;
    if (vueProtegee()) {
      Dialogue.fermer?.(null);
      rendreVueActuelle();
    }
    majVerrou();
    Panneaux.fermer("reglages");
    Panneaux.fermer("rapport");
    if (avertir) toast("Glacis est verrouillé.");
  },
};
["pointerdown", "keydown"].forEach(typeGeste =>
  document.addEventListener(
    typeGeste,
    () => {
      if (Code.ouvert) Code.derniere = Date.now();
    },
    true
  )
);
/** Met à jour le bouton du verrou (barre de menus) selon l'état du code. */
function majVerrou() {
  const puce = $("#chipVerrou");
  if (!puce) return;
  puce.classList.toggle("hidden", !(Code.defini() && Code.actif()));
}
Cadence.chaque(30, () => Code.actif());

export { Code, majVerrou };
