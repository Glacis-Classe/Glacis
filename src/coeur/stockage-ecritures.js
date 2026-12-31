/* Écritures du stockage : les données changées s'écrivent dans le dossier par groupes, une écriture à la fois, reprises
   après un échec passager ; à la fermeture de la page, ce qui n'est pas encore écrit est recopié dans le navigateur.
   Couche : socle (coeur/). Partie de Store (coeur/stockage.js), ajoutée par Store.declarerPartie : « this » est Store.
     Emploie aussi les deux postes (stockage-postes.js : changeAilleurs, reunir, reprendreAilleurs) et le format du
     dossier (stockage-format.js : prendreCeQuiAttend, garderEnConflit), par Store.
   Données : écrit les fichiers du dossier de la classe pour leurs propriétaires (Store.set) ; en cas d'échec ou à la
     fermeture, la copie de secours PREFIXE_DES_CLES + « : » + clé et la liste PREFIXE_DES_CLES + « -horsligne » (HorsLigne) du navigateur.
   Accroches : écoute « pagehide » de la fenêtre (copie de secours, puis dernière tentative d'écriture) et « beforeunload »
     (le navigateur demande avant de fermer, si une donnée n'est encore nulle part) ; annonce
     « dossier:repris » (la clé, ce qu'elle disait avant) quand les changements d'un autre poste sont réunis à ceux d'ici.
   Pourquoi ainsi : Store est écrit en plusieurs fichiers (declarerPartie), un par sujet, pour que chacun se lise seul ; ce
     fichier ne connaît que les noms de coeur/stockage.js, qui ne l'importe pas (aucune boucle). */
import { toutRafraichir } from "./application.js";
import { Crochets } from "./crochets.js";
import { DroitsAcces } from "./droits-acces.js";
import { PREFIXE_DES_CLES } from "./edition.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";
import { CopieEnBase, HorsLigne, siLeNavigateurLePermet } from "./stockage-navigateur.js";
import { Store } from "./stockage.js";

/** Glacis change de dossier. ecrites : ce que le dossier d'avant finit encore d'écrire (clé, texte) ; connus : le texte de chaque
 *  fichier au moment de partir (Store.connus), d'où part ce que le dossier choisi recevra.
 *  @typedef {{ecrites: Map<string, string>, connus: Record<string, string>}} Partance */
/** Les membres que ce module ajoute à Store (décrits un par un plus bas).
 *  @typedef {{enCours: Set<string>, REPRISES: number[], alertees: Set<string>, aReprendre: Set<string>, reprise: ?ReturnType<typeof setTimeout>,
 *    delaiReprise: number, pasEncoreEcrite: (cle: string) => boolean, ecrireSur: (chemin: string, texte: string | Uint8Array<ArrayBuffer>) => Promise<void>,
 *    echecEcriture(cle: string, e: unknown, gardee?: boolean): void, ecritureReussie: (cle: string) => void, reprendrePlusTard: () => void, remettreEnAttente: () => number,
 *    file: Promise<boolean>, vider: () => Promise<boolean>, viderFile: () => Promise<boolean>,
 *    aSonTour: <Rendu>(travail: () => Promise<Rendu>) => Promise<Rendu>, oublierCeQuiAttend: () => void,
 *    noterAVerser: (cle: string) => void, copieDeSecours: (cle: string) => Promise<boolean>, sauverAvantFermeture: () => void,
 *    risqueDePerte: () => boolean, confirmerEcriture: (cle: string, texte: string) => void, enPartance: ?Partance,
 *    quitterCeDossier: () => void, resterDansCeDossier: () => void, ecritureFinie: (cle: string, texte: string) => void}} MembresDesEcritures */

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
  aReprendre: new Set(), // clés à retenter plus tard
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
  /** Une écriture a échoué : la noter, prévenir une fois, garder la donnée et retenter plus tard. Un second message part si
   *  le navigateur, à son tour, ne peut plus la garder. @param {string} cle @param {?Error | undefined} e
   *  @param {boolean} [gardee] vrai si le navigateur en garde une copie */
  echecEcriture(cle, e, gardee = true) {
    console.warn("écriture", cle, e);
    this.enPartance?.ecrites.delete(cle); // une version plus ancienne était passée ; celle-ci reste à écrire
    JournalErreurs.rattrapee(e, "dossier : écriture de " + this.chemin(cle) + " (" + (e?.name || "erreur") + ")");
    if (!this.alertees.has(cle) || (!gardee && !this.sansCopie.has(cle)))
      toast(
        `Impossible d'enregistrer dans le dossier : ${this.chemin(cle)}. ` +
          (gardee
            ? "Gardé dans ce navigateur en attendant."
            : "Ce navigateur n'a plus de place pour en garder une copie. Laissez Glacis ouvert : il réessaie tout seul."),
        "warn",
        gardee ? undefined : 20000
      );
    this.alertees.add(cle);
    if (gardee) this.sansCopie.delete(cle);
    else this.sansCopie.add(cle);
    this.aReprendre.add(cle);
    this.reprendrePlusTard();
  },
  /** @param {string} cle */
  ecritureReussie(cle) {
    this.aReprendre.delete(cle);
    this.sansCopie.delete(cle);
    if (this.alertees.delete(cle) && !this.alertees.size) this.delaiReprise = 30000;
  },
  /** Retente plus tard les écritures en échec, de plus en plus espacées (5 min au plus). Pendant un remplacement, celles que
   *  le remplaçant ne peut qu'essayer attendent la fin : la mémoire tient ses essais, et le navigateur ce qui est à écrire. */
  reprendrePlusTard() {
    if (this.reprise || this.gele) return;
    this.reprise = setTimeout(async () => {
      this.reprise = null;
      if (!this.dir || this.gele) return;
      if (!this.remettreEnAttente()) {
        this.delaiReprise = 30000;
        return;
      }
      this.delaiReprise = Math.min(this.delaiReprise * 2, 300000);
      await this.vider();
    }, this.delaiReprise);
  },
  /** Les écritures en échec sont à refaire au prochain passage ; rend leur nombre. */
  remettreEnAttente() {
    const cles = [...this.aReprendre].filter(cle => cle in this.memoire && DroitsAcces.enregistrable(cle));
    for (const cle of cles) this.attente.add(cle);
    return cles.length;
  },
  /* une seule écriture à la fois : deux enregistrements rapprochés ne se croisent jamais sur le même fichier */
  file: Promise.resolve(true),
  /** Écrit tout ce qui attend, après les écritures déjà lancées ; rend vrai si tout est écrit. */
  vider() {
    const promesse = this.file.then(() => this.viderFile());
    this.file = promesse.catch(() => true);
    return promesse;
  },
  /** Fait un travail à son tour dans la file : aucune donnée ne s'écrit pendant qu'il change le dossier lui-même. Ce qui
   *  change pendant ce temps attend. @template Rendu @param {() => Promise<Rendu>} travail @returns {Promise<Rendu>} */
  aSonTour(travail) {
    const tour = this.file.then(travail);
    this.file = tour.then(
      () => true,
      () => true
    );
    return tour;
  },
  /** Oublie ce qui attendait d'être écrit : la restauration vient de remplacer ces fichiers, et la mémoire va les relire ; ou bien le
   *  dossier choisi est celui d'une autre classe. */
  oublierCeQuiAttend() {
    clearTimeout(this.minuterie);
    this.attente.clear();
    this.aReprendre.clear();
  },
  /** Écrit chaque donnée en attente dans son fichier ; en cas d'échec, garde une copie dans le navigateur.
   *  @returns {Promise<boolean>} */
  async viderFile() {
    const { cles, plusRecent } = await this.prendreCeQuiAttend();
    if (plusRecent !== null) return this.garderEnConflit(plusRecent, cles);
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
          const avant = this.memoire[cle];
          this.memoire[cle] = reunion.donnee;
          Crochets.annoncer("dossier:repris", cle, avant);
          texte = JSON.stringify(reunion.donnee, null, 2);
          this.reunions.push(cle);
          setTimeout(toutRafraichir); // les sections venues de l'autre poste se voient ici
        }
        await this.ecrireSur(this.chemin(cle), texte);
        this.ecritureFinie(cle, texte);
      } catch (e) {
        toutEcrit = false;
        const copie = this.copieDeSecours(cle); // la copie d'abord : la version de départ ne doit pas prendre sa place
        this.noterAVerser(cle); // même sans copie : rebrancher le dossier ne doit pas remplacer la mémoire
        this.echecEcriture(cle, e, await copie);
      } finally {
        this.enCours.delete(cle);
      }
    }
    return toutEcrit;
  },
  /** Note une donnée à verser dans le dossier à son retour, avec sa version de départ : le fichier tel que cette séance
   *  l'a lu, sinon la valeur par défaut, ou la copie que ce navigateur garde d'un réglage. Déjà notée par une séance
   *  précédente et fichier pas lu depuis : la version de départ d'alors reste la bonne. De même quand Glacis change de dossier : ce
   *  qui vient de s'écrire dans celui d'avant n'est pas dans l'autre. @param {string} cle */
  noterAVerser(cle) {
    const dejaNotee = HorsLigne.liste().includes(cle);
    if (dejaNotee && this.enPartance) return;
    const depart =
      (this.enPartance ?? this).connus[cle] ??
      (dejaNotee ? undefined : (this.departs[cle] ?? this.reglagesRepris[cle]));
    HorsLigne.ajouter(cle);
    if (depart !== undefined) HorsLigne.garderLeDepart(cle, depart, this.GROS.has(cle));
  },
  /** Copie de secours d'une donnée dans le navigateur ; la réponse dit si elle est vraiment gardée. Le stockage local
   *  d'abord : il écrit sur-le-champ, avant toute attente, même pendant la fermeture. Une grosse donnée (fiches de l'Atelier
   *  avec leurs images, sons des rappels) peut y dépasser la place : elle part alors dans la base du navigateur (CopieEnBase).
   *  @param {string} cle @returns {Promise<boolean>} */
  copieDeSecours(cle) {
    try {
      localStorage.setItem(PREFIXE_DES_CLES + ":" + cle, JSON.stringify(this.memoire[cle]));
      CopieEnBase.oublierLeNumero(cle);
      return Promise.resolve(true);
    } catch (e) {
      if (this.GROS.has(cle)) return CopieEnBase.garder(cle, this.memoire[cle]);
      console.warn("copie de secours", cle, e);
      JournalErreurs.rattrapee(e, "navigateur : copie de secours de " + cle);
      return Promise.resolve(false);
    }
  },
  /* La page se ferme (onglet fermé, F5, PC éteint) : une écriture dans le dossier n'a pas le temps de finir.
     Les modifications en attente ou en cours d'écriture sont recopiées tout de suite dans le navigateur et
     marquées « à verser » : au prochain démarrage, elles passent dans le dossier avant toute lecture. Une clé marquée dont
     aucune copie n'est arrivée sort de la liste à ce moment-là (verserHorsLigne). */
  sauverAvantFermeture() {
    if (!this.dir) return;
    for (const cle of new Set([...this.attente, ...this.enCours])) {
      if (!(cle in this.memoire)) continue;
      this.copieDeSecours(cle);
      this.noterAVerser(cle);
    }
  },
  /** Vrai si fermer maintenant peut perdre du travail : une donnée que ni le dossier ni le navigateur n'ont pu garder, ou
   *  une donnée pas encore écrite et trop grosse pour le stockage local (la base du navigateur, plus lente, n'a pas toujours
   *  fini avant la fermeture). */
  risqueDePerte() {
    if (this.sansCopie.size) return true;
    if (!this.dir) return false;
    this.sauverAvantFermeture();
    return [...this.attente, ...this.enCours].some(cle => {
      if (!(cle in this.memoire)) return false;
      let copie = null;
      siLeNavigateurLePermet(() => (copie = localStorage.getItem(PREFIXE_DES_CLES + ":" + cle)));
      return copie !== JSON.stringify(this.memoire[cle]);
    });
  },
  /** Pendant que Glacis change de dossier : ce que celui d'avant finit d'écrire attend aussi, dans le navigateur, celui qui vient
   *  d'être choisi. Rien le reste du temps. @type {?Partance} */
  enPartance: null,
  /** Glacis commence à changer de dossier. */
  quitterCeDossier() {
    this.enPartance = { ecrites: new Map(), connus: { ...this.connus } };
  },
  /** Il garde finalement celui-ci : ce qui s'y est écrit entre-temps n'attend plus. */
  resterDansCeDossier() {
    const ecrites = this.enPartance?.ecrites ?? [];
    this.enPartance = null;
    for (const [cle, texte] of ecrites) {
      this.confirmerEcriture(cle, texte);
      this.ecritureReussie(cle);
    }
  },
  /** Le fichier contient ce texte. @param {string} cle @param {string} texte */
  ecritureFinie(cle, texte) {
    this.connus[cle] = texte;
    if (this.enPartance) {
      this.enPartance.ecrites.set(cle, texte);
      this.noterAVerser(cle);
      this.copieDeSecours(cle).then(gardee => gardee || !this.enPartance?.ecrites.has(cle) || this.sansCopie.add(cle));
      return;
    }
    this.confirmerEcriture(cle, texte);
    this.ecritureReussie(cle);
  },
  /** Une écriture a réussi : la donnée n'est plus « à verser » et sa copie du navigateur suit. @param {string} cle
   *  @param {string} texte */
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
/* fermeture demandée alors qu'une donnée n'est encore nulle part : le navigateur demande confirmation, et les écritures
   ont le temps de finir */
window.addEventListener("beforeunload", evenement => {
  if (!Store.gele && Store.risqueDePerte()) evenement.preventDefault();
});
