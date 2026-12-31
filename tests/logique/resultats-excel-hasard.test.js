// couvre: resultats/resultats-excel.js resultats/resultats-excel-lecture.js resultats/resultats-excel-fusion.js
/* Le classeur Excel des résultats, au hasard : l'enseignant saisit dans Glacis et dans Excel, vide des cases, insère des lignes, recopie
   ou renomme des feuilles, laisse Excel ouvert, importe lui-même une copie ; le classeur est verrouillé, abîmé, remplacé par une vieille
   copie ; Glacis est fermé puis rouvert, sur un ou deux ordinateurs. Après chaque relecture, cinq choses restent vraies :
   1. aucune case remplie dans Glacis ne devient vide ;
   2. une case de Glacis n'est remplacée que par une valeur tapée dans Excel, ou reste à vérifier ; et jamais si aucun classeur
      n'avait encore montré celle de Glacis ;
   3. rien de ce qui a été tapé dans Excel ne disparaît : Glacis l'a pris, ou l'a mis à vérifier ;
   4. une saisie à vérifier le reste, tant que Glacis ne dit pas la même chose, qu'il ne lit rien d'autre de nouveau dans sa case et que
      l'enseignant n'a pas effacé sa ligne ;
   5. quand tout est calme, le classeur dit la même chose que Glacis.
   Chaque valeur tapée est unique (dans la case d'une note, c'est un sigle inconnu) : on sait donc toujours d'où elle vient. Les notes
   valables, elles, se répètent : seule la première règle les suit. Le tirage est le même à chaque lancement, et court : un fichier
   d'essais a dix secondes, même sur une machine chargée. HASARD_TIRAGES=2000 en joue davantage, à partir de HASARD_PREMIER. */
import {
  dansExcel,
  feuillesDuClasseur,
  photographier,
  redemarrer,
  relierLaClasse,
  remettre,
  remplacerLeClasseur,
  sansLignesVides,
  Resultats,
  ResultatsExcel,
  Store,
  verrouiller,
  Xlsx,
} from "./classeur-de-la-classe.mjs";
import { bloc } from "./verifications.mjs";
import { contenuDeGlacis } from "../../src/resultats/resultats-excel-contenu.js";

const TIRAGES = +(process.env.HASARD_TIRAGES || 5),
  PREMIER = +(process.env.HASARD_PREMIER || 1),
  GESTES = 40,
  ELEVES = ["Alice", "Bruno", "Chloé"];
console.warn = () => {}; // un classeur verrouillé est noté dans la console : ici, c'est voulu
/** Un tirage au sort qui se rejoue : la même graine donne la même suite. @param {number} graine */
const tirageDe = graine => () => {
  graine = (graine + 0x6d2b79f5) | 0;
  let melange = Math.imul(graine ^ (graine >>> 15), 1 | graine);
  melange = (melange + Math.imul(melange ^ (melange >>> 7), 61 | melange)) ^ melange;
  return ((melange ^ (melange >>> 14)) >>> 0) / 4294967296;
};
/** Ce que Glacis contient, repère par repère (les cases remplies seulement). */
const contenu = () =>
  new Map(
    [...contenuDeGlacis(Resultats, Resultats.donnees(), ELEVES).values()]
      .filter(({ valeur }) => valeur)
      .map(({ repere, valeur }) => [repere, valeur])
  );

/** Une feuille d'un classeur, même si l'enseignant l'a renommée. */
const feuilleNommee = (feuilles, nom) => feuilles[nom] || feuilles[`${nom} T1`];

/** Une partie : la classe, Excel, et ce qu'on sait de chaque valeur. */
class Partie {
  /** @param {number} graine @param {{deuxPostes?: boolean, deuxCles?: boolean}} [options] `deuxCles` : l'autre ordinateur a créé la
   *  sienne avant de recevoir celle-ci */
  constructor(graine, { deuxPostes = false, deuxCles = false } = {}) {
    Object.assign(this, { graine, deuxPostes, deuxCles, hasard: tirageDe(graine), numero: 0, histoire: [] });
    this.tapeesDansExcel = new Set();
    this.endroits = new Map(); // la case où chacune a été tapée
    this.montrees = new Set(); // les valeurs de Glacis qu'un classeur a déjà montrées
    this.dernieres = new Map(); // la dernière valeur tapée dans chaque case d'Excel
    this.abandonnees = new Set(); // les valeurs d'Excel que l'enseignant a lui-même remplacées ou effacées
    this.connues = new Set(); // les valeurs d'Excel que Glacis a prises ou mises à vérifier
    this.photos = [];
    this.excel = null; // le classeur ouvert dans Excel : ses feuilles, telles qu'elles étaient à l'ouverture
    this.autrePoste = null;
  }
  choisir(liste) {
    return liste[Math.floor(this.hasard() * liste.length)];
  }
  /** Une valeur jamais vue. */
  nouvelle(origine) {
    return `${origine} ${++this.numero}`;
  }
  echouer(raison) {
    throw new Error(`tirage ${this.graine} : ${raison}\n    ${this.histoire.join("\n    ")}`);
  }

  /* ---------- les gestes dans Glacis ---------- */
  saisirDansGlacis() {
    const eleve = this.choisir(ELEVES),
      valeur = this.hasard() < 0.12 ? "" : this.nouvelle("glacis"),
      cas = this.choisir(["texte", "texte", "libelle", "note"]);
    if (cas === "note") {
      Resultats.poser("lire", eleve, this.choisir(["A", "PA", "NA", ""]));
      return "note";
    }
    if (cas === "texte") Resultats.appr(1, eleve, true).generale = valeur;
    else if (valeur) Resultats.competence("compter").lib = valeur;
    Resultats.ecrire();
    return `${cas} ${eleve} = ${valeur || "(vide)"}`;
  }
  /** Les deux premières vérifications : rien n'a disparu de Glacis, rien n'y a été remplacé à tort. */
  verifierLesCases(avant, apres) {
    for (const [repere, valeur] of avant) {
      const suite = apres.get(repere);
      if (suite === valeur) continue;
      if (!suite) this.echouer(`${repere} : « ${valeur} » a disparu de Glacis`);
      if (repere.startsWith("note")) continue; // quatre codes seulement : on ne sait pas d'où vient chacun
      const gardee = ResultatsExcel.aVerifier.some(({ excel }) => excel === valeur);
      if (!this.tapeesDansExcel.has(suite) && !gardee)
        this.echouer(
          `${repere} : « ${valeur} », remplacée par « ${suite} » qui ne vient pas d'Excel, n'est pas à vérifier`
        );
      if (!this.montrees.has(valeur))
        this.echouer(`${repere} : « ${valeur} », jamais montrée, remplacée par « ${suite} »`);
    }
  }
  /** La quatrième : rien n'a quitté la liste à vérifier sans raison. `retapees` : les cases où Glacis vient de lire une valeur nouvelle.
   *  Si c'est une copie enregistrée avant la dernière frappe, et que Glacis n'avait pas lue, rien ne la distingue d'une retouche. */
  verifierLaListe(avant, presentes, retapees = new Set()) {
    for (const valeur of avant)
      if (!presentes.has(valeur) && !this.abandonnees.has(valeur) && !retapees.has(this.endroits.get(valeur)))
        this.echouer(`« ${valeur} » a quitté la liste à vérifier sans raison`);
  }
  /** L'enseignant importe lui-même une copie du classeur : Glacis n'y perd rien non plus. */
  async importerUneCopie() {
    if (!this.photos.length) return "aucune copie";
    const avant = contenu(),
      aVerifierAvant = this.saisiesAVerifier(),
      { octets, modif } = this.choisir(this.photos),
      lastModified = this.hasard() < 0.5 ? modif : modif + 86_400_000; // réenregistrée le lendemain
    const bilan = await ResultatsExcel.importer(new File([octets], "copie.xlsx", { lastModified }), false);
    if (bilan) ResultatsExcel.planifier(); // comme la fenêtre d'import
    const apres = contenu();
    this.verifierLesCases(avant, apres);
    this.verifierLaListe(aVerifierAvant, new Set([...apres.values(), ...this.saisiesAVerifier()]));
    return bilan ? `${bilan.refusees.length} montrée(s)` : "illisible";
  }
  /** Une relecture, avec les quatre premières vérifications. */
  async relire() {
    const avant = contenu(),
      aVerifierAvant = this.saisiesAVerifier(),
      fichierAvant = await this.valeursDExcel();
    await ResultatsExcel.synchroniser();
    const apres = contenu();
    this.verifierLesCases(avant, apres);
    const presentes = new Set([...apres.values(), ...this.saisiesAVerifier()]);
    const nouvelles = (fichierAvant || []).filter(valeur => !this.connues.has(valeur));
    this.verifierLaListe(aVerifierAvant, presentes, new Set(nouvelles.map(valeur => this.endroits.get(valeur))));
    for (const valeur of presentes) this.connues.add(valeur);
    if (fichierAvant && !ResultatsExcel.illisible)
      for (const valeur of fichierAvant)
        if (!this.connues.has(valeur))
          this.echouer(`« ${valeur} », tapé dans Excel, n'est ni dans Glacis ni à vérifier`);
    this.connues = new Set([...this.connues, ...((await this.valeursDExcel()) || [])]);
    await this.noterCeQueMontreLeClasseur();
    return ResultatsExcel.illisible ? "illisible" : `relu, ${ResultatsExcel.aVerifier.length} à vérifier`;
  }
  /** Les valeurs tapées dans Excel qui sont à vérifier. */
  saisiesAVerifier() {
    return ResultatsExcel.aVerifier.map(({ excel }) => excel).filter(valeur => this.tapeesDansExcel.has(valeur));
  }
  async lireLeClasseur() {
    return feuillesDuClasseur().catch(() => null);
  }
  /** Les valeurs tapées dans Excel que le classeur du dossier contient en ce moment ; null s'il est illisible. */
  async valeursDExcel() {
    const feuilles = await this.lireLeClasseur();
    if (!feuilles) return null;
    return Object.values(feuilles)
      .flat(2)
      .filter(valeur => this.tapeesDansExcel.has(valeur));
  }
  async noterCeQueMontreLeClasseur() {
    for (const valeur of Object.values((await this.lireLeClasseur()) || {}).flat(2)) this.montrees.add(valeur);
  }

  /* ---------- les gestes dans Excel ---------- */
  async ouvrirExcel() {
    this.excel = await this.lireLeClasseur();
    this.tientLeFichier = this.hasard() < 0.5; // Excel sous Windows verrouille le fichier, un autre tableur non
    verrouiller(!!this.excel && this.tientLeFichier);
    if (!this.excel) return "ne s'ouvre pas";
    return this.tientLeFichier ? "ouvert, verrouillé" : "ouvert";
  }
  /** Tape (ou vide) une case du classeur ouvert, puis l'enregistre une fois sur deux. */
  async taperDansExcel() {
    if (!this.excel) return this.ouvrirExcel();
    const valeur = this.hasard() < 0.3 ? "" : this.nouvelle("excel"),
      ligne = 1 + Math.floor(this.hasard() * ELEVES.length),
      cas = this.choisir(["texte", "texte", "libelle", "note"]);
    const place = {
      texte: ["Appréciations", ligne, 2],
      libelle: ["Compétences", 2, 4],
      note: ["Français", 1 + ligne, 1],
    }[cas];
    const endroit = `${cas} ${cas === "libelle" ? "" : ligne}`,
      tape = cas === "note" ? this.choisir(["A", "PA", "NA", valeur]) : valeur; // une note unique est un sigle inconnu
    this.poserDansExcel(...place, tape);
    this.abandonnees.add(this.dernieres.get(endroit));
    this.dernieres.set(endroit, tape);
    if (tape === valeur && valeur) {
      this.tapeesDansExcel.add(valeur);
      this.endroits.set(valeur, endroit);
    }
    const suite = this.hasard() < 0.6 ? await this.enregistrerDansExcel() : "";
    return `${cas} ligne ${ligne} = ${tape || "(vide)"} ${suite}`;
  }
  poserDansExcel(feuille, rang, colonne, valeur) {
    const lignes = feuilleNommee(this.excel, feuille);
    (lignes[rang] ||= [])[colonne] = valeur;
  }
  /** Remanie le classeur ouvert, sans toucher à ce que disent ses cases. */
  remanierDansExcel() {
    if (!this.excel) return "Excel fermé";
    const nom = this.choisir(["Français", "Mathématiques", "Appréciations", "Compétences"]),
      lignes = feuilleNommee(this.excel, nom),
      cas = this.choisir(["remarque", "recopier", "renommer", "effacer une saisie à vérifier"]);
    if (cas === "remarque") lignes[lignes.length + 1] = ["", "", "", "", "une remarque"];
    if (cas === "recopier") this.excel[`${nom} (2)`] = structuredClone(lignes);
    if (cas === "renommer" && this.excel[nom]) {
      this.excel[`${nom} T1`] = lignes;
      delete this.excel[nom];
    }
    if (cas === "effacer une saisie à vérifier" && this.excel["À vérifier"]?.[1]) {
      this.abandonnees.add(this.excel["À vérifier"][1][2]);
      this.excel["À vérifier"][1] = [];
    }
    return `${cas} (${nom})`;
  }
  /** Enregistre le classeur ouvert par-dessus celui du dossier. */
  async enregistrerDansExcel() {
    if (!this.excel) return "Excel fermé";
    const classeur = Xlsx.creer(
      Object.entries(this.excel).map(([nom, lignes]) => ({
        nom,
        lignes: sansLignesVides(lignes),
      }))
    );
    remplacerLeClasseur(await classeur.arrayBuffer());
    return "enregistré";
  }
  /** Excel se ferme : le classeur peut de nouveau s'écrire. */
  async fermerExcel() {
    this.excel = null;
    verrouiller(false);
    return "";
  }

  /* ---------- ce qui arrive au fichier, à Glacis, à l'ordinateur ---------- */
  async garderUnePhoto() {
    if (await this.lireLeClasseur()) this.photos.push(await photographier());
    return "";
  }
  /** Une vieille copie du classeur revient (synchronisation, clé USB). */
  async remettreUnePhoto() {
    if (!this.photos.length || this.excel) return "rien à remettre";
    remettre(this.choisir(this.photos));
    return "";
  }
  /** Le classeur devient illisible, le temps d'une copie. */
  async abimer() {
    if (this.excel || !(await this.lireLeClasseur())) return "rien";
    this.photos.push(await photographier());
    remplacerLeClasseur(this.choisir(["", "PK\u0003\u0004 à moitié copié"]));
    return "";
  }
  /** Glacis est fermé puis rouvert. */
  async redemarrerGlacis() {
    redemarrer();
    return "";
  }
  /** Passe à l'autre ordinateur : ses propres résultats, son propre navigateur, le même dossier. */
  async changerDePoste() {
    if (!this.deuxPostes) return "un seul poste";
    const ici = { resultats: structuredClone(Store.get("resultats")), navigateur: { ...localStorage } };
    const laBas = this.autrePoste || { resultats: structuredClone(ici.resultats), navigateur: {} };
    if (!this.autrePoste && this.deuxCles) delete laBas.resultats.suiviDuClasseur;
    this.autrePoste = ici;
    localStorage.clear();
    for (const [cle, valeur] of Object.entries(laBas.navigateur)) localStorage.setItem(cle, valeur);
    Resultats.enregistrer(structuredClone(laBas.resultats));
    redemarrer();
    return "";
  }

  /** Un geste au hasard, noté dans l'histoire de la partie. */
  async geste() {
    const nom = this.choisir([
      ...["saisirDansGlacis", "saisirDansGlacis", "saisirDansGlacis", "relire", "relire", "relire", "relire"],
      ...[
        "taperDansExcel",
        "taperDansExcel",
        "taperDansExcel",
        "taperDansExcel",
        "remanierDansExcel",
        "enregistrerDansExcel",
        "fermerExcel",
      ],
      ...["garderUnePhoto", "remettreUnePhoto", "abimer", "redemarrerGlacis", "changerDePoste", "importerUneCopie"],
    ]);
    this.histoire.push(nom);
    const suite = await this[nom]();
    this.histoire[this.histoire.length - 1] += ` : ${suite}`;
  }
  /** Tout se calme : Excel se ferme, le classeur se lit, Glacis le relit ; il doit dire la même chose que Glacis. */
  async finir() {
    await this.fermerExcel();
    if (!(await this.lireLeClasseur())) remettre(this.photos.at(-1));
    this.histoire.push("fin");
    await this.relire();
    await this.relire();
    if (this.deuxPostes) return; // l'autre poste a pu écrire des notes que celui-ci n'a pas encore reçues
    const feuilles = await feuillesDuClasseur(),
      [appreciations, competences] = ["Appréciations", "Compétences"].map(nom => feuilleNommee(feuilles, nom));
    const dansLeClasseur = [
        ...ELEVES.map((_, rang) => appreciations[1 + rang][2] ?? ""),
        competences.find(([code]) => code === "compter")[4],
      ],
      dansGlacis = [
        ...ELEVES.map(eleve => Resultats.appr(1, eleve)?.generale || ""),
        Resultats.competence("compter").lib,
      ];
    if (dansLeClasseur.join() !== dansGlacis.join())
      this.echouer(`le classeur dit ${dansLeClasseur}, Glacis ${dansGlacis}`);
  }
}
/** Joue des parties entières, une graine après l'autre. */
async function jouer(premiere, nombre, options) {
  for (let graine = premiere; graine < premiere + nombre; graine++) {
    await relierLaClasse({ evals: { lire: { Alice: { code: "A", date: "2026-10-01" } } } });
    const partie = new Partie(graine, options);
    await partie.noterCeQueMontreLeClasseur();
    for (let numero = 0; numero < GESTES; numero++) await partie.geste();
    await partie.finir();
  }
}

bloc(
  "au hasard, sur un seul ordinateur : aucune note de Glacis ne disparaît, rien de tapé dans Excel ne se perd",
  { timeout: 0 },
  () => jouer(PREMIER, TIRAGES)
);
bloc("au hasard, sur deux ordinateurs qui partagent le classeur : pareil", { timeout: 0 }, () =>
  jouer(1_000_000 + PREMIER, TIRAGES, { deuxPostes: true })
);
bloc("au hasard, sur deux ordinateurs qui n'ont pas la même clé : pareil", { timeout: 0 }, () =>
  jouer(2_000_000 + PREMIER, TIRAGES, { deuxPostes: true, deuxCles: true })
);
