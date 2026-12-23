/* Résultats ↔ classeur Excel : « Glacis/resultats/resultats.xlsx ».
   - Écriture : chaque saisie dans Glacis met le classeur à jour (une feuille par discipline : élèves × compétences,
     cases avec les sigles réglés (A, PA, NA, D, Abs par défaut) ; une feuille « Appréciations » : élève × période du
     livret, générale et par discipline ; une feuille « Compétences » ; une feuille « Lisez-moi »). Le fichier .xlsx
     lui-même est fabriqué par resultats-xlsx.js.
   - Lecture : quand le classeur a été modifié (Excel, OnlyOffice, LibreOffice), Glacis relit les cases au retour au
     premier plan (et toutes les minutes) ; la fusion dans les résultats est dans resultats-excel-lecture.js. Une
     colonne ajoutée dans Excel (titre en ligne 1, code vide) devient une compétence.
   - Sans dossier : export d'une copie et import ponctuel d'un classeur. Le classeur contient les noms des élèves : il
     reste dans le dossier de la classe.
   Couche : fonctions (resultats/). Emploie coeur/ (stockage, cadence, dialogues), resultats-xlsx.js (fabriquer le
     .xlsx) et resultats.js (la grille).
   Données : écrit et lit resultats/resultats.xlsx dans le dossier de la classe ; garde {modif, taille} du classeur
     déjà relu dans le navigateur (clé PREFIXE_DES_CLES + « -resxl ») ; un classeur relu met les résultats à jour par
     Resultats.enregistrer.
   Accroches : s'ajoute à Resultats (declarerPartie : Resultats.excel) : Resultats.ecrire appelle planifier, le bouton
     Excel de l'onglet ouvre fenetre ; relecture au retour au premier plan (focus de la fenêtre) et toutes les minutes
     (Cadence.chaque) ; reçoit la lecture par ResultatsExcel.declarerPartie ; Xlsx sert aussi au modèle d'emploi du
     temps (journee/configuration-classe.js).
   Pourquoi ainsi : resultats.js n'emploie plus ce module : l'écran des Résultats ne dépend pas du classeur ; coupé en
     trois modules (plus de 700 lignes de code) : fabriquer le classeur, le lire, le garder à jour. */
import { demarre } from "../coeur/application.js";
import { Cadence } from "../coeur/cadence.js";
import { Dialogue } from "../coeur/dialogues.js";
import { PREFIXE_DES_CLES } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { elementExige, esc } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { telechargerFichier } from "../coeur/telechargement.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { PROG_PAR_ID, RES_DISC } from "./programme-cp.js";
import { ClasseurXlsx, melangeHex } from "./resultats-xlsx.js";
import { Resultats } from "./resultats.js";

/** Ce qu'on mélange à la couleur d'un code pour en tirer, dans le classeur, le texte (foncé) et le fond (clair).
 *  @type {Readonly<Record<string, string>>} */
const COULEURS_MELANGE_EXCEL = Object.freeze({ assombrir: "#000000", eclaircir: "#ffffff" });

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./programme-cp.js").Attendu} Attendu */
/** @typedef {import("./resultats.js").DonneesDesResultats} Donnees */
/** @typedef {import("./resultats-xlsx.js").CodeXlsx} CodeXlsx */
/** @typedef {import("./resultats-xlsx.js").FeuilleXlsx} FeuilleXlsx */
/** Le fichier Excel des résultats tout entier : ses membres (ce module) et la lecture (resultats-excel-lecture.js).
 *  @typedef {typeof classeurExcel & import("./resultats-excel-lecture.js").MembresDeLaLecture} ResultatsExcelComplet */
/** Le fichier Excel des résultats : ce que Resultats.excel offre aux autres modules. @typedef {ResultatsExcelComplet} MembresDuClasseur */

const RES_XLSX = "resultats.xlsx";
/** L'écriture d'un classeur .xlsx (resultats-xlsx.js), sous le nom que les autres dossiers emploient (journée, vitrine). */
const Xlsx = ClasseurXlsx;

/** Le texte de la fenêtre « Excel » selon l'état : pas de dossier, classeur lié (et sa date), ou classeur à créer.
 *  @param {File|null} fichier le classeur lié, s'il existe
 *  @param {string} quand sa date de dernière modification, en toutes lettres */
function etatDuClasseurHtml(fichier, quand) {
  if (!Store.dir)
    return (
      `<p class="small">Glacis n'est pas relié au dossier de la classe : le classeur ne peut pas être suivi` +
      ` automatiquement. Vous pouvez exporter une copie ou importer un classeur.</p>`
    );
  if (fichier)
    return (
      `<p class="resultatsInformationsCompletes"><b>Classeur lié</b> · « Glacis/resultats/${RES_XLSX} » · modifié ${esc(quand)}</p>` +
      `<p class="small">Chaque saisie dans Glacis met le classeur à jour ; ce que vous écrivez dans Excel (puis` +
      ` enregistrez) revient dans Glacis quand vous y revenez. Fermez le classeur avant de saisir dans l'appli.</p>`
    );
  return (
    `<p class="small">Créez le classeur : une feuille par discipline (élèves × compétences), une feuille pour les` +
    ` appréciations, mise à jour à chaque saisie, et relue quand vous le modifiez dans Excel, OnlyOffice ou LibreOffice.</p>`
  );
}

/** Le fichier Excel des résultats (resultats/) : le lire, l'écrire, le comparer à ce qui est enregistré. */
const classeurExcel = {
  /** Une partie du classeur écrite dans un autre module (resultats/resultats-excel-lecture.js) y ajoute ses membres ;
   *  elle ne peut pas en remplacer un (règle « chacun chez soi »). @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`ResultatsExcel.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this))[k] =
        /** @type {Record<string, unknown>} */ (partie)[k];
    }
  },
  /** Vrai quand le classeur n'a pas pu être écrit parce qu'il est ouvert ailleurs. @type {boolean} */
  _bloque: false,
  /** Vrai pendant l'enregistrement d'un classeur qu'on vient de lire (rien à réécrire). @type {boolean} */
  _import: false,
  /** Vrai pendant une synchronisation ou une vérification. @type {boolean} */
  _encours: false,
  /** L'attente avant la prochaine synchronisation. @type {ReturnType<typeof setTimeout> | undefined} */
  minuterie: undefined,
  /** L'attente avant la prochaine vérification, au retour dans l'appli. @type {ReturnType<typeof setTimeout> | undefined} */
  _fx: undefined,
  /** Les codes tels qu'ils s'affichent (sigles, couleurs réglées dans le rouage des Résultats). @returns {CodeXlsx[]} */
  codes() {
    const resultats = Resultats,
      reglages = resultats.reg();
    return ["A", "PA", "NA", "D", "Abs"]
      .filter(code => code !== "D" || reglages.avecD)
      .map(code => {
        const couleurReglee = reglages.couleurs?.[code],
          defaut = Xlsx.codes.find(codeXlsx => codeXlsx.sigle === code);
        return {
          code,
          sigle: resultats.sig(code, reglages),
          texte: couleurReglee
            ? melangeHex(couleurReglee, COULEURS_MELANGE_EXCEL.assombrir, 0.82)
            : /** @type {CodeXlsx} */ (defaut).texte,
          fond: couleurReglee
            ? melangeHex(couleurReglee, COULEURS_MELANGE_EXCEL.eclaircir, 0.16)
            : /** @type {CodeXlsx} */ (defaut).fond,
        };
      });
  },
  FEUILLE_C: "Compétences",
  FEUILLE_L: "Lisez-moi",
  FEUILLE_A: "Appréciations",
  /* ---------- fabrication du classeur ---------- */
  classeur() {
    const resultats = Resultats,
      donnees = resultats.donnees(),
      listeEleves = eleves();
    const feuilles = [
      ...this.feuillesDisc(resultats, donnees, listeEleves),
      this.feuilleAppr(resultats, donnees, listeEleves),
      this.feuilleComp(resultats, donnees),
      this.feuilleAide(resultats),
    ];
    return Xlsx.creer(feuilles, this.codes());
  },
  /** une feuille par discipline qui a des compétences : élèves × compétences, cases avec les sigles réglés
   *  @param {ResultatsComplet} resultats
   *  @param {Donnees} donnees
   *  @param {string[]} listeEleves
   *  @returns {FeuilleXlsx[]}
   */
  feuillesDisc(resultats, donnees, listeEleves) {
    const feuilles = [];
    for (const discipline of RES_DISC) {
      const competences = donnees.competences.filter(competence => competence.disc === discipline.k);
      if (!competences.length) continue;
      const lignes = [
        [{ valeur: "Élève", style: 1 }, ...competences.map(competence => ({ valeur: competence.lib, style: 1 }))],
        [
          { valeur: "code (ne pas modifier)", style: 2 },
          ...competences.map(competence => ({ valeur: competence.id, style: 2 })),
        ],
        ...listeEleves.map(eleve => [
          { valeur: eleve, style: 4 },
          ...competences.map(competence => {
            const valeur = resultats.codeDe(competence.id, eleve);
            return { valeur: valeur ? resultats.sig(valeur) : "", style: 3 };
          }),
        ]),
      ];
      feuilles.push({
        nom: Xlsx.nomFeuille(discipline.n),
        lignes,
        largeurs: [22, ...competences.map(() => 15)],
        hauteurs: { 0: 75 },
        figer: [2, 1],
        valeurs:
          competences.length && listeEleves.length
            ? `B3:${Xlsx.colonne(competences.length)}${listeEleves.length + 2}`
            : "",
      });
    }
    return feuilles;
  },
  /** la feuille des appréciations : une ligne par élève et par période du livret
   *  @param {ResultatsComplet} resultats
   *  @param {Donnees} donnees
   *  @param {string[]} listeEleves
   *  @returns {FeuilleXlsx}
   */
  feuilleAppr(resultats, donnees, listeEleves) {
    /* appréciations : une ligne par élève et par période du livret, jusqu'à la période en cours */
    const nombreA = resultats.decoupe().periodes.length,
      jusqu = Math.min(
        nombreA,
        Math.max(
          1,
          resultats.perLsuDe(resultats.periodeActuelle()),
          ...Object.keys(donnees.appr || {})
            .map(Number)
            .filter(cle => cle <= nombreA)
        )
      );
    const disciplines = RES_DISC.filter(
      discipline =>
        donnees.competences.some(competence => competence.disc === discipline.k) ||
        Object.values(donnees.appr || {}).some(periode =>
          Object.values(periode).some(appreciation => appreciation.disciplines?.[discipline.k]?.trim())
        )
    );
    const lignesA = [
      [
        { valeur: "Élève", style: 1 },
        { valeur: "Période", style: 1 },
        { valeur: "Appréciation générale", style: 1 },
        ...disciplines.map(discipline => ({ valeur: discipline.n, style: 1 })),
      ],
    ];
    for (let i = 1; i <= jusqu; i++)
      listeEleves.forEach(eleve => {
        const appreciation = resultats.appr(i, eleve);
        lignesA.push([
          { valeur: eleve, style: 4 },
          { valeur: resultats.perNom(i), style: 3 },
          { valeur: appreciation?.generale || "", style: 5 },
          ...disciplines.map(discipline => ({ valeur: appreciation?.disciplines?.[discipline.k] || "", style: 5 })),
        ]);
      });
    return { nom: this.FEUILLE_A, lignes: lignesA, largeurs: [22, 9, 70, ...disciplines.map(() => 45)], figer: [1, 2] };
  },
  /** la feuille des compétences : code, discipline, niveau, domaine, libellé, périodes, lien au programme, coefficient
   *  @param {ResultatsComplet} resultats
   *  @param {Donnees} donnees
   *  @returns {FeuilleXlsx}
   */
  feuilleComp(resultats, donnees) {
    return {
      nom: this.FEUILLE_C,
      largeurs: [11, 20, 8, 28, 44, 10, 70, 12],
      figer: [1, 0],
      lignes: [
        ["Code", "Discipline", "Niveau", "Domaine", "Libellé", "Périodes", "Lien au programme", "Coefficient"].map(
          titre => ({ valeur: titre, style: 1 })
        ),
        ...donnees.competences.map(competence => {
          const programme = /** @type {Attendu | undefined} */ (competence.prog && PROG_PAR_ID[competence.prog]);
          return [
            { valeur: competence.id, style: 2 },
            { valeur: resultats.discInfo(competence.disc).n, style: 5 },
            { valeur: competence.niv || programme?.n || "", style: 5 },
            { valeur: competence.dom || "", style: 5 },
            { valeur: competence.lib, style: 5 },
            { valeur: (competence.per || []).join(", "), style: 5 },
            { valeur: programme ? `${programme.n} · ${programme.dom} : ${programme.titre}` : "", style: 5 },
            { valeur: +(/** @type {number} */ (competence.coef)) || 1, style: 3 },
          ];
        }),
      ],
    };
  },
  /** la feuille « Lisez-moi » : comment utiliser le classeur
   *  @param {ResultatsComplet} resultats
   *  @returns {FeuilleXlsx}
   */
  feuilleAide(resultats) {
    const aide = [
      "Glacis · résultats de la classe",
      "",
      "Une feuille par discipline : une ligne par élève, une colonne par compétence.",
      `Codes : ${this.codes()
        .map(entree => `${entree.sigle} (${resultats.lib(/** @type {string} */ (entree.code)).toLowerCase()})`)
        .join(", ")}. Une case vide = pas encore évalué.`,
      "Glacis relit ce classeur quand vous revenez dans l'appli : enregistrez-le (format .xlsx) dans « Glacis/resultats ».",
      "Ajouter une compétence : écrivez son libellé en ligne 1 d'une colonne vide et laissez la ligne « code » vide.",
      "Ne modifiez pas les codes (ligne 2) ni les noms des élèves (colonne A) : ils servent à retrouver chaque case.",
      "Feuille « Compétences » : vous pouvez y changer le libellé, le domaine, les périodes (ex. 1, 2) et le coefficient.",
      "Feuille « Appréciations » : une ligne par élève et par période du livret ; 1 500 caractères au plus pour l'appréciation générale, 600 par discipline.",
      "Saisissez soit dans Excel, soit dans Glacis, pas les deux en même temps : fermez le classeur avant de saisir dans l'appli.",
      "Ce classeur contient les noms des élèves : ne le diffusez pas.",
    ];
    return {
      nom: this.FEUILLE_L,
      largeurs: [120],
      lignes: aide.map((ligne, i) => [i ? ligne : { valeur: ligne, style: 6 }]),
    };
  },
  /* ---------- fichier lié dans le dossier ---------- */
  connu() {
    try {
      return JSON.parse(localStorage.getItem(PREFIXE_DES_CLES + "-resxl") || "null");
    } catch {
      return null;
    }
  },
  /** Retient la date et la taille du fichier lu, pour savoir plus tard s'il a été modifié ailleurs.
   *  @param {File} fichier
   *  @returns {void}
   */
  retenir(fichier) {
    try {
      localStorage.setItem(
        PREFIXE_DES_CLES + "-resxl",
        JSON.stringify({ modif: fichier.lastModified, taille: fichier.size })
      );
    } catch {
      // stockage du navigateur indisponible : on ne saura simplement pas si le classeur a changé
    }
  },
  /** Retrouve (ou crée) le fichier du classeur dans le dossier « resultats » ; null si c'est impossible.
   *  @param {boolean} [creer]
   *  @returns {Promise<FichierDeLaClasse | null>}
   */
  async handle(creer) {
    if (!Store.dir) return null;
    return Store.sousDossier(["resultats"], !!creer)
      .then(dossier => dossier.getFileHandle(RES_XLSX, { create: !!creer }))
      .catch(() => null);
  },
  /** Écrit le classeur dans le dossier ; dit si cela a réussi (échec : le classeur est ouvert ailleurs).
   *  @param {boolean} [creer]
   *  @returns {Promise<boolean>}
   */
  async ecrire(creer) {
    const h = await this.handle(creer);
    if (!h) return false;
    try {
      const w = await h.createWritable();
      await w.write(this.classeur());
      await w.close();
      this.retenir(await h.getFile());
      this._bloque = false;
      return true;
    } catch (err) {
      console.warn("résultats xlsx", err);
      JournalErreurs.rattrapee(err, "résultats : fichier Excel");
      if (!this._bloque)
        toast(
          "Le classeur Excel des résultats est ouvert ailleurs : il sera mis à jour quand vous l'aurez fermé.",
          "warn",
          7000
        );
      this._bloque = true;
      return false;
    }
  },
  /* une saisie dans l'appli : mise à jour du classeur un peu plus tard */
  planifier() {
    if (this._import || !Store.dir) return;
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => this.synchroniser(), 1800);
  },
  /** Relit le classeur s'il a été modifié dans Excel, puis le réécrit avec les saisies de l'appli. */
  async synchroniser() {
    if (this._encours) return;
    this._encours = true;
    try {
      const h = await this.handle();
      if (!h) return;
      const fichier = await h.getFile(),
        k = this.connu();
      if (!k || k.modif !== fichier.lastModified || k.taille !== fichier.size)
        await ResultatsExcel.importer(fichier, true); // modifié dans Excel d'abord
      await this.ecrire();
    } finally {
      this._encours = false;
    }
  },
  /* retour dans l'appli : le classeur a-t-il été modifié ? */
  async verifier() {
    if (this._encours || !Store.dir) return;
    this._encours = true;
    try {
      const h = await this.handle();
      if (!h) return;
      const fichier = await h.getFile(),
        k = this.connu();
      if (!k || k.modif !== fichier.lastModified || k.taille !== fichier.size)
        await ResultatsExcel.importer(fichier, true);
      else if (this._bloque) await this.ecrire();
    } catch (err) {
      console.warn("résultats xlsx", err);
      JournalErreurs.rattrapee(err, "résultats : fichier Excel");
    } finally {
      this._encours = false;
    }
  },
  /** Télécharge une copie du classeur (.xlsx). */
  telecharger() {
    telechargerFichier(this.classeur(), `resultats-${texteDeLaDate(maintenant())}.xlsx`);
  },
  /* ---------- fenêtre « Excel » ---------- */
  async fenetre() {
    // le classeur lié (s'il existe) et sa date de dernière modification
    const h = await this.handle(),
      fichier = h && (await h.getFile().catch(() => null));
    const quand = fichier
      ? new Date(fichier.lastModified).toLocaleString("fr-FR", {
          weekday: "long",
          day: "numeric",
          month: "long",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";
    // la fenêtre : texte selon l'état (pas de dossier, classeur lié, pas encore créé), puis les boutons possibles
    const reponse = await Dialogue.ouvrir(
      `<h3>Résultats et Excel</h3>
      ${etatDuClasseurHtml(fichier, quand)}
      <div class="resultatsExcelBoutons">${Store.dir && !fichier ? `<button class="btn actionPrincipale" data-action-classeur="creer">Créer le classeur lié</button>` : ""}
        ${
          fichier
            ? `<button class="btn actionPrincipale" data-action-classeur="relire">Relire maintenant</button>\
<button class="btn" data-action-classeur="ecrire">Réécrire depuis Glacis</button>`
            : ""
        }
        <button class="btn" data-action-classeur="exporter">${svg("exporter", "iconeSvg iconeDansTexte")}Exporter une copie (.xlsx)</button>
        <button class="btn" data-action-classeur="importer">Importer un classeur…</button><input type="file" accept=".xlsx" class="hidden" id="resultatsExcelImport"></div>
      <p class="small">Le classeur contient les noms des élèves : il reste dans le dossier de la classe et ne se diffuse pas.</p>
      <div class="boutonsDialogue"><span style="flex:1"></span><button class="btn" data-annuler>Fermer</button></div>`,
      (
        /** @type {ElementDePage} */ boite,
        /** @type {(reponse: {action: string, fichier?: File} | null) => void} */ fermer
      ) => {
        // « Importer » ouvre le sélecteur de fichiers caché ; les autres boutons ferment la fenêtre en rendant leur choix
        boite
          .querySelectorAll("[data-action-classeur]")
          .forEach(
            (/** @type {ElementDePage} */ bouton) =>
              (bouton.onclick = () =>
                /** @type {string} */ (bouton.dataset.actionClasseur) === "importer"
                  ? elementExige("#resultatsExcelImport", boite).click()
                  : fermer({ action: /** @type {string} */ (bouton.dataset.actionClasseur) }))
          );
        elementExige("#resultatsExcelImport", boite).onchange = evenement =>
          /** @type {FileList} */ (/** @type {HTMLInputElement} */ (evenement.target).files)[0] &&
          fermer({
            action: "fichier",
            fichier: /** @type {FileList} */ (/** @type {HTMLInputElement} */ (evenement.target).files)[0],
          });
        elementExige("[data-annuler]", boite).onclick = () => fermer(null);
      }
    );
    // faire ce qui a été choisi après la fermeture, puis redessiner les Résultats
    if (!reponse) return;
    await this.faireLeChoix(reponse, fichier);
    Resultats.rendre();
  },
  /** Fait ce qui a été choisi dans la fenêtre « Excel » : créer, relire, réécrire, exporter ou importer.
   *  @param {{action: string, fichier?: File}} reponse
   *  @param {File | null} fichier
   *  @returns {Promise<void>}
   */
  async faireLeChoix(reponse, fichier) {
    if (reponse.action === "creer") {
      if (await this.ecrire(true))
        toast(
          `Classeur créé : « Glacis/resultats/${RES_XLSX} ». Ouvrez-le avec Excel ou OnlyOffice : Glacis suivra vos modifications.`
        );
    } else if (reponse.action === "relire" && fichier) await ResultatsExcel.importer(fichier, true);
    else if (reponse.action === "ecrire") {
      if (await this.ecrire()) toast("Classeur réécrit depuis Glacis.");
    } else if (reponse.action === "exporter") this.telecharger();
    else if (reponse.action === "fichier") {
      if (await ResultatsExcel.importer(/** @type {File} */ (reponse.fichier), false)) this.planifier();
    }
  },
};
/** Le fichier Excel des résultats, lecture comprise (resultats-excel-lecture.js l'y ajoute par `declarerPartie`). */
const ResultatsExcel = /** @type {ResultatsExcelComplet} */ (classeurExcel);
/* toute écriture des résultats prépare la mise à jour du classeur */
window.addEventListener("focus", () => {
  if (demarre) {
    clearTimeout(ResultatsExcel._fx);
    ResultatsExcel._fx = setTimeout(() => ResultatsExcel.verifier(), 900);
  }
});
Cadence.chaque(
  60,
  () => {
    if (demarre) ResultatsExcel.verifier();
  },
  { visible: true }
);

/* Resultats.ecrire et le bouton Excel passent par Resultats.excel : resultats.js n'emploie plus ce module */
Resultats.declarerPartie({ excel: ResultatsExcel });

export { Xlsx, ResultatsExcel };
