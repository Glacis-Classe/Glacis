/* =====================================================================
   CODE DE PROTECTION (Réglages, notes, rapports, mode modification du calendrier)
   Le code n'est pas stocké en clair : seule une empreinte (SHA-256) l'est.
   Déverrouillé, il se reverrouille après 30 minutes sans activité.
   =====================================================================
   Couche : socle (coeur/). Emploie les dialogues, les panneaux et les préférences ; employé par Réglages, Résultats et
     tout ce qui est protégé.
   Données : écrit la préférence « codeHash » (empreinte du code) : le seul module qui l'écrit ; garde dans le navigateur
     le nombre de séries de codes faux et la fin de l'attente (clé MC + "-code-attente").
   Codes faux (audit de sécurité, lot E) : après 3 codes faux de suite, il faut attendre avant de réessayer, de plus en
     plus longtemps (30 s, 1 min, 2 min… jusqu'à 15 min) ; l'attente tient même si la page est rechargée. Le message
     d'échec ne dit plus comment retirer le code : la marche à suivre est dans Réglages › Code de protection.
   Accroches : Cadence (reverrouillage après 30 minutes sans activité). */
import { MC } from "./edition.js";
import { Cadence } from "./cadence.js";
import { $ } from "./page.js";
import { toast } from "./messages.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { Prefs } from "./preferences.js";
import { Dialogue } from "./dialogues.js";
import { rendreVueActuelle, vueProtegee } from "./vues.js";
import { Panneaux } from "./panneaux.js";

/** Attente après des codes faux : `series` (séries de 3 codes faux de suite) et `jusqua` (fin de l'attente, en ms). */
const AttenteCode = {
  cle: MC + "-code-attente",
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
  /** Garde l'attente dans le navigateur (null : la retire) ; un navigateur qui refuse l'écriture n'arrête rien. */
  ecrire(valeur) {
    try {
      if (valeur) localStorage.setItem(this.cle, JSON.stringify(valeur));
      else localStorage.removeItem(this.cle);
    } catch (e) {
      JournalErreurs.rattrapee(e, "attente du code");
    }
  },
};

/** Durée lisible pour le message d'attente : « 45 s », « 2 min ». */
function dureeTexte(secondes) {
  return secondes < 60 ? `${secondes} s` : `${Math.ceil(secondes / 60)} min`;
}

/** Le code de protection : defini, definir, supprimer, exiger (demande le code si besoin), verrouiller ; reverrouillage après 30 minutes. */
const Code = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  ouvert: false,
  derniere: Date.now(),
  defini() {
    return !!Prefs.lire().codeHash;
  },
  /** Calcule l'empreinte d'un code (pour ne pas garder le code lui-même). */
  async empreinte(code) {
    const texte = MC + ":" + code;
    try {
      const condensat = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte));
      return [...new Uint8Array(condensat)].map(octet => octet.toString(16).padStart(2, "0")).join("");
    } catch {
      let h = 2166136261;
      for (const caractere of texte) {
        h ^= caractere.charCodeAt(0);
        h = Math.imul(h, 16777619);
      }
      return "f" + (h >>> 0).toString(16);
    }
  },
  actif() {
    if (this.ouvert && Date.now() - this.derniere > 30 * 60000) this.verrouiller(false);
    return this.ouvert;
  },
  /** Demande le code et refuse tant qu'il est faux. */
  async exiger(raison = "Code de protection") {
    if (!this.defini() || this.actif()) return true;
    const attente = AttenteCode.restante();
    if (attente) {
      toast(`Trop de codes faux. Réessayez dans ${dureeTexte(attente)}.`, "warn", 8000);
      return false;
    }
    for (let essai = 0; essai < 3; essai++) {
      const code = await Dialogue.code(raison, essai ? "Code incorrect, réessayez." : "Entrez le code à 4 chiffres.");
      if (code == null) return false;
      if ((await this.empreinte(code)) === Prefs.lire().codeHash) {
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
