/* Écritures du stockage : les données changées s'écrivent dans le dossier par groupes, une écriture à la fois, reprises
   après un échec passager ; à la fermeture de la page, ce qui n'est pas encore écrit est recopié dans le navigateur.
   Couche : socle (coeur/). Partie de Store (coeur/stockage.js), ajoutée par Store.declarerPartie : « this » est Store.
     Emploie aussi les deux postes (stockage-postes.js : changeAilleurs, reunir, reprendreAilleurs) et le format du
     dossier (stockage-format.js : prendreCeQuiAttend, garderEnConflit), par Store.
   Données : écrit les fichiers du dossier de la classe pour leurs propriétaires (Store.set) ; en cas d'échec ou à la
     fermeture, la copie de secours PREFIXE_DES_CLES + « : » + clé et la liste PREFIXE_DES_CLES + « -horsligne » (HorsLigne) du navigateur.
   Accroches : écoute « pagehide » de la fenêtre (copie de secours, puis dernière tentative d'écriture).
   Pourquoi ainsi : Store est écrit en plusieurs fichiers (declarerPartie), un par sujet, pour que chacun se lise seul ; ce
     fichier ne connaît que les noms de coeur/stockage.js, qui ne l'importe pas (aucune boucle). */
import { toutRafraichir } from "./application.js";
import { PREFIXE_DES_CLES } from "./edition.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";
import { DossierRetenu, HorsLigne, siLeNavigateurLePermet } from "./stockage-navigateur.js";
import { estClasse, Store } from "./stockage.js";
import { horodatage } from "./temps.js";

/** Les membres que ce module ajoute à Store (décrits un par un plus bas).
 *  @typedef {{enCours: Set<string>, REPRISES: number[], alertees: Set<string>, aReprendre: Set<string>, reprise: ?ReturnType<typeof setTimeout>,
 *    delaiReprise: number, pasEncoreEcrite: (cle: string) => boolean, ecrireSur: (chemin: string, texte: string | Uint8Array<ArrayBuffer>) => Promise<void>,
 *    echecEcriture(cle: string, e: unknown): void, ecritureReussie: (cle: string) => void, reprendrePlusTard: () => void,
 *    file: Promise<boolean>, vider: () => Promise<boolean>, viderFile: () => Promise<boolean>,
 *    noterAVerser: (cle: string) => void, copieDeSecours: (cle: string) => boolean, sauverAvantFermeture: () => void, confirmerEcriture: (cle: string, texte: string) => void}} MembresDesEcritures */

/** Les écritures dans le dossier (membres de Store).
 *  @type {MembresDesEcritures & ThisType<typeof Store>} */
const EcrituresDuStockage = {
  /** @type {Set<string>} */
  enCours: new Set(), // clés dont l'écriture dans le dossier n'est pas terminée
  /* Une écriture peut échouer un instant sans que rien soit perdu : dossier synchronisé (Nuage, OneDrive…)
     qui tient encore le fichier précédent, antivirus, clé USB lente. On réessaie donc avant d'alerter, on n'alerte
     qu'une fois par fichier et par panne, et on retente plus tard sans rien demander (30 s, puis de plus en plus
     espacé, 5 min au plus). La cause est notée dans le journal des erreurs. */
  REPRISES: [300, 1000, 2500], // attentes (ms) entre les essais d'une même écriture
  /** @type {Set<string>} */
  alertees: new Set(), // clés dont l'échec a déjà été signalé
  /** @type {Set<string>} */
  aReprendre: new Set(), // clés à retenter plus tard (préférences comprises, qui ne sont pas « à verser »)
  /** @type {?ReturnType<typeof setTimeout>} */
  reprise: null,
  delaiReprise: 30000,
  /** Vrai si la donnée a un changement fait ici qui n'est pas encore dans son fichier. @param {string} cle */
  pasEncoreEcrite(cle) {
    return this.attente.has(cle) || this.enCours.has(cle) || this.aReprendre.has(cle);
  },
  /** Écrit un fichier en réessayant plusieurs fois (attentes de REPRISES) avant d'abandonner. @param {string} chemin @param {string | Uint8Array<ArrayBuffer>} texte */
  async ecrireSur(chemin, texte) {
    for (let i = 0; ; i++) {
      try {
        return await this.ecrireFichier(chemin, texte);
      } catch (e) {
        if (i >= this.REPRISES.length || !this.dir) throw e;
        await new Promise(fin => setTimeout(fin, this.REPRISES[i]));
      }
    }
  },
  /** Une écriture a échoué : la noter, prévenir une fois, garder la donnée et retenter plus tard.
   *  @param {string} cle @param {?Error | undefined} e */
  echecEcriture(cle, e) {
    console.warn("écriture", cle, e);
    JournalErreurs.rattrapee(e, "dossier : écriture de " + this.chemin(cle) + " (" + (e?.name || "erreur") + ")");
    if (!this.alertees.has(cle)) {
      this.alertees.add(cle);
      toast(
        "Impossible d'enregistrer dans le dossier : " + this.chemin(cle) + ". Gardé dans ce navigateur en attendant.",
        "warn"
      );
    }
    this.aReprendre.add(cle);
    this.reprendrePlusTard();
  },
  /** @param {string} cle */
  ecritureReussie(cle) {
    this.aReprendre.delete(cle);
    if (this.alertees.delete(cle) && !this.alertees.size) this.delaiReprise = 30000;
  },
  /** Retente plus tard les écritures en échec, de plus en plus espacées (5 min au plus). */
  reprendrePlusTard() {
    if (this.reprise || this.gele) return;
    this.reprise = setTimeout(async () => {
      this.reprise = null;
      if (!this.dir || this.gele) return;
      const cles = [...this.aReprendre].filter(cle => cle in this.memoire);
      if (!cles.length) {
        this.delaiReprise = 30000;
        return;
      }
      this.delaiReprise = Math.min(this.delaiReprise * 2, 300000);
      for (const cle of cles) this.attente.add(cle);
      await this.vider();
    }, this.delaiReprise);
  },
  /* une seule écriture à la fois : deux enregistrements rapprochés ne se croisent jamais sur le même fichier */
  file: Promise.resolve(true),
  /** Écrit tout ce qui attend, après les écritures déjà lancées ; rend vrai si tout est écrit. */
  vider() {
    const promesse = this.file.then(() => this.viderFile());
    this.file = promesse.catch(() => true);
    return promesse;
  },
  /** Écrit chaque donnée en attente dans son fichier ; en cas d'échec, garde une copie dans le navigateur.
   *  @returns {Promise<boolean>} */
  async viderFile() {
    const { cles, plusRecent } = await this.prendreCeQuiAttend();
    if (plusRecent !== null) return this.garderEnConflit(plusRecent, cles.filter(estClasse), horodatage());
    let toutEcrit = true;
    for (const cle of cles) this.enCours.add(cle);
    for (const cle of cles) {
      let texte = JSON.stringify(this.memoire[cle], null, 2);
      try {
        const texteAilleurs = await this.changeAilleurs(cle);
        if (texteAilleurs != null) {
          const reunion = this.reunir(cle, texteAilleurs);
          if (!reunion || reunion.opposees.length) {
            await this.reprendreAilleurs(cle, texteAilleurs);
            continue;
          }
          this.memoire[cle] = reunion.donnee;
          texte = JSON.stringify(reunion.donnee, null, 2);
          this.reunions.push(cle);
          setTimeout(toutRafraichir); // les sections venues de l'autre poste se voient ici
        }
        await this.ecrireSur(this.chemin(cle), texte);
        this.connus[cle] = texte;
        this.confirmerEcriture(cle, texte);
        this.ecritureReussie(cle);
      } catch (e) {
        toutEcrit = false;
        if (estClasse(cle)) {
          this.copieDeSecours(cle); // la copie d'abord : la version de départ ne doit pas prendre sa place
          this.noterAVerser(cle); // même sans copie : rebrancher le dossier ne doit pas remplacer la mémoire
        }
        this.echecEcriture(cle, e);
      } finally {
        this.enCours.delete(cle);
      }
    }
    return toutEcrit;
  },
  /** Note une donnée à verser dans le dossier à son retour, avec sa version de départ : le fichier tel que cette séance
   *  l'a lu, sinon la valeur par défaut. Déjà notée par une séance précédente et fichier pas lu depuis : la version de
   *  départ d'alors reste la bonne. @param {string} cle */
  noterAVerser(cle) {
    const depart = this.connus[cle] ?? (HorsLigne.liste().includes(cle) ? undefined : this.departs[cle]);
    HorsLigne.ajouter(cle);
    if (depart !== undefined) HorsLigne.garderLeDepart(cle, depart, this.GROS.has(cle));
  },
  /** Copie de secours d'une donnée de la classe dans le navigateur ; rend faux si aucune copie n'a pu partir. Le
   *  stockage local d'abord : il écrit sur-le-champ, même pendant la fermeture. Une grosse donnée (fiches de
   *  l'Atelier avec leurs images) peut y dépasser la place : elle part alors dans la base du navigateur, et l'ancienne
   *  copie du stockage local est effacée pour ne pas passer devant au démarrage (prechargerGros). @param {string} cle */
  copieDeSecours(cle) {
    const nom = PREFIXE_DES_CLES + ":" + cle;
    try {
      localStorage.setItem(nom, JSON.stringify(this.memoire[cle]));
      return true;
    } catch (e) {
      if (this.GROS.has(cle)) {
        siLeNavigateurLePermet(() => localStorage.removeItem(nom));
        DossierRetenu.set("store:" + cle, this.memoire[cle]);
        return true;
      }
      console.warn("copie de secours", cle, e);
      JournalErreurs.rattrapee(e, "navigateur : copie de secours de " + cle);
      return false;
    }
  },
  /* La page se ferme (onglet fermé, F5, PC éteint) : une écriture dans le dossier n'a pas le temps de finir.
     Les modifications en attente ou en cours d'écriture sont recopiées tout de suite dans le navigateur et
     marquées « à verser » : au prochain démarrage, elles passent dans le dossier avant toute lecture. */
  sauverAvantFermeture() {
    if (!this.dir) return;
    for (const cle of new Set([...this.attente, ...this.enCours])) {
      if (!estClasse(cle) || !(cle in this.memoire)) continue;
      if (this.copieDeSecours(cle)) this.noterAVerser(cle);
    }
  },
  /** Une écriture a réussi : la donnée n'est plus « à verser » et sa copie du navigateur suit.
   *  @param {string} cle @param {string} texte */
  confirmerEcriture(cle, texte) {
    // Une modification faite pendant l'écriture attend son propre enregistrement.
    if (JSON.stringify(this.memoire[cle], null, 2) !== texte) return;
    HorsLigne.retirer(cle);
    this.cache(cle, this.memoire[cle]);
  },
};
Store.declarerPartie(EcrituresDuStockage);

/* à la fermeture : copie immédiate de ce qui n'est pas encore écrit, puis tentative d'écriture */
window.addEventListener("pagehide", () => {
  try {
    Store.sauverAvantFermeture();
    Store.vider().catch(() => {});
  } catch (e) {
    console.warn(e);
    JournalErreurs.rattrapee(e, "navigateur : copie de secours à la fermeture");
  }
});
