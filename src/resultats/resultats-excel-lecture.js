/* Résultats ↔ classeur Excel : la lecture. Quand le classeur a été modifié (Excel, OnlyOffice, LibreOffice), ses cases
   reviennent dans les résultats : une feuille « Compétences » (libellé, domaine, périodes, coefficient), une feuille
   « Appréciations » (colonnes reconnues par leur titre) et une feuille par discipline (une colonne ajoutée dans Excel,
   titre en ligne 1 et code vide, devient une compétence). Un élève ou un code inconnu est noté au bilan de lecture.
   Couche : fonctions (resultats/), partie de `ResultatsExcel` (resultats-excel.js, `declarerPartie`). Emploie coeur/
     (xlsx-lecture, messages, temps), eleves/ (la liste de la classe) et resultats.js (la grille).
   Données : lit un classeur ; met à jour compétences, évaluations et appréciations de resultats/resultats.json par
     Resultats.enregistrer ; ne touche pas au dossier de la classe (c'est resultats-excel.js qui lit le fichier lié).
   Accroches : ajoute ses membres à ResultatsExcel (`importer`, appelé par la fenêtre « Excel », le retour dans l'appli
     et la minuterie ; `appliquer`, `changementsLus`, `alertesDeLecture`…).
   Pourquoi ainsi : sortie de resultats-excel.js (plus de 700 lignes de code). */
import { toast } from "../coeur/messages.js";
import { esc } from "../coeur/page.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { lireXlsx } from "../coeur/xlsx-lecture.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { RES_DISC } from "./programme-cp.js";
import { ResultatsExcel } from "./resultats-excel.js";
import { ClasseurXlsx, colonneAppreciation, rxNorm } from "./resultats-xlsx.js";
import { LSU_LIM, Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./resultats.js").DonneesDesResultats} Donnees */
/** @typedef {import("./resultats-excel.js").ResultatsExcelComplet} ResultatsExcelComplet */
/** Ce que la lecture d'un classeur a changé. @typedef {{cases: number, comps: number, nouv: number, appr: number, inconnus: Set<string>, codes: Set<string>}} BilanDeLecture */
/** Ce que la lecture d'un classeur emploie tout du long. @typedef {{R: ResultatsComplet, donnees: Donnees, parNom: Map<string, string>,
 *  parId: Map<string, Competence>, bilan: BilanDeLecture, auj: string, code: (cellule: unknown) => string | null | undefined}} ContexteDeLecture */
/** Les lignes lues de chaque feuille du classeur, rangées par nom de feuille. @typedef {Record<string, unknown[][]>} FeuillesLues */
/** Ce que ces membres ajoutent à ResultatsExcel (voir resultats-excel.js). @typedef {{
 *    appliquer: (feuilles: FeuillesLues) => BilanDeLecture,
 *    lireCompetences: (feuilleCompetences: unknown[][] | undefined, contexte: ContexteDeLecture) => void,
 *    relireCompetence: (competence: Competence, ligne: unknown[]) => number,
 *    relireCoefficient: (competence: Competence, ligne: unknown[]) => number,
 *    lireAppreciations: (feuilleAppreciations: unknown[][] | undefined, contexte: ContexteDeLecture) => void,
 *    relireAppreciation: (resultats: ResultatsComplet, i: number, e: string, colonne: string, valeur: unknown) => boolean,
 *    lireDisciplines: (feuilles: FeuillesLues, contexte: ContexteDeLecture) => void,
 *    lireFeuilleDeDiscipline: (nom: string, lignes: unknown[][], contexte: ContexteDeLecture) => void,
 *    competenceDeLaColonne: (id: string, lib: string, disc: string, contexte: ContexteDeLecture) => Competence | null,
 *    relireCasesDeLEleve: (e: string, ligne: unknown[], colonnes: Array<Competence | null>, contexte: ContexteDeLecture) => void,
 *    importer: (fichier: File, auto: boolean) => Promise<boolean>,
 *    changementsLus: (bilan: BilanDeLecture) => string[], alertesDeLecture: (bilan: BilanDeLecture) => string[]}} MembresDeLaLecture */

/** @type {MembresDeLaLecture & ThisType<ResultatsExcelComplet>} */
const membresDeLaLecture = {
  /** ---------- lecture d'un classeur (fusion dans les résultats) ----------
   *  @param {FeuillesLues} feuilles
   *  @returns {BilanDeLecture}
   */
  appliquer(feuilles) {
    const resultats = Resultats,
      donnees = resultats.donnees(),
      listeEleves = eleves();
    const parNom = new Map(listeEleves.map(eleve => [rxNorm(eleve), eleve])),
      parId = new Map(donnees.competences.map(competence => [competence.id, competence]));
    const bilan = { cases: 0, comps: 0, nouv: 0, appr: 0, inconnus: new Set(), codes: new Set() },
      auj = texteDeLaDate(maintenant());
    const sigles = new Map(
      ["NA", "PA", "A", "D", "Abs"].map(code => [resultats.sig(code).toUpperCase().replace(/\s+/g, ""), code])
    );
    /** Lit un code de case (sigle écrit en toutes lettres ou abrégé) ; « » si la case est vide, null si le code est
     *  inconnu. */
    const code = (/** @type {unknown} */ cellule) => {
      const texte = String(cellule ?? "")
        .trim()
        .toUpperCase()
        .replace(/\s+/g, "");
      if (!texte) return "";
      if (sigles.has(texte)) return sigles.get(texte);
      return { A: "A", PA: "PA", NA: "NA", D: "D", ABS: "Abs", AB: "Abs", X: "Abs" }[texte] ?? null;
    };
    const contexte = { R: resultats, donnees, parNom, parId, bilan, auj, code };
    this.lireCompetences(feuilles[this.FEUILLE_C], contexte);
    this.lireAppreciations(feuilles[this.FEUILLE_A], contexte);
    this.lireDisciplines(feuilles, contexte);
    return bilan;
  },
  /** feuille Compétences : libellé, domaine, périodes, coefficient
   *  @param {unknown[][] | undefined} feuilleCompetences
   *  @param {ContexteDeLecture} contexte
   *  @returns {void}
   */
  lireCompetences(feuilleCompetences, { parId, bilan }) {
    if (!feuilleCompetences) return;
    for (const ligne of feuilleCompetences.slice(1)) {
      const competence = ligne && parId.get(String(ligne[0] ?? "").trim());
      if (competence) bilan.comps += this.relireCompetence(competence, ligne);
    }
  },
  /** Reprend d'une ligne de la feuille Compétences le libellé, le domaine, les périodes et le coefficient ; rend le
   *  nombre de changements.
   *  @param {Competence} competence
   *  @param {unknown[]} ligne
   *  @returns {number}
   */
  relireCompetence(competence, ligne) {
    let changements = 0;
    const lib = String(ligne[4] ?? "").trim(),
      dom = String(ligne[3] ?? "").trim(),
      per = [...new Set(String(ligne[5] ?? "").match(/[1-5]/g) || [])].map(Number).sort();
    if (lib && lib !== competence.lib) {
      competence.lib = lib;
      changements++;
    }
    if (dom !== (competence.dom || "")) {
      competence.dom = dom;
      changements++;
    }
    if (per.join() !== (competence.per || []).join()) {
      competence.per = per;
      changements++;
    }
    return changements + this.relireCoefficient(competence, ligne);
  },
  /** Reprend le coefficient d'une ligne de la feuille Compétences (de 0,1 à 100) ; rend 1 s'il a changé, sinon 0.
   *  @param {Competence} competence
   *  @param {unknown[]} ligne
   *  @returns {number}
   */
  relireCoefficient(competence, ligne) {
    const k = +String(ligne[7] ?? "").replace(",", ".");
    if (!(k >= 0.1 && k <= 100 && k !== (+(/** @type {number} */ (competence.coef)) || 1))) return 0;
    competence.coef = k;
    return 1;
  },
  /** feuille Appréciations : colonnes reconnues par leur titre
   *  @param {unknown[][] | undefined} feuilleAppreciations
   *  @param {ContexteDeLecture} contexte
   *  @returns {void}
   */
  lireAppreciations(feuilleAppreciations, { R: resultats, parNom, bilan }) {
    if (feuilleAppreciations?.length) {
      const nombreA = resultats.decoupe().periodes.length,
        colonnes = (feuilleAppreciations[0] || []).map((entete, j) => (j < 2 ? null : colonneAppreciation(entete)));
      for (const ligne of feuilleAppreciations.slice(1)) {
        if (!ligne || ligne[0] == null || !String(ligne[0]).trim()) continue;
        const e = parNom.get(rxNorm(ligne[0]));
        if (!e) {
          bilan.inconnus.add(String(ligne[0]).trim());
          continue;
        }
        const i = +(String(ligne[1] ?? "").match(/\d/)?.[0] || 0);
        if (!i || i > nombreA) continue;
        colonnes.forEach((colonne, j) => {
          if (colonne && this.relireAppreciation(resultats, i, e, colonne, ligne[j])) bilan.appr++;
        });
      }
    }
  },
  /** Reprend une appréciation (générale ou d'une discipline) d'un élève pour une période du livret, coupée à la longueur
   *  permise ; dit si elle a changé.
   *  @param {ResultatsComplet} resultats
   *  @param {number} i
   *  @param {string} e
   *  @param {string} colonne
   *  @param {unknown} valeur
   *  @returns {boolean}
   */
  relireAppreciation(resultats, i, e, colonne, valeur) {
    const generale = colonne === "g",
      texte = String(valeur ?? "")
        .trim()
        .slice(0, generale ? LSU_LIM.generale : LSU_LIM.discipline),
      appreciation = resultats.appr(i, e);
    if (texte === ((generale ? appreciation?.generale : appreciation?.disciplines?.[colonne]) || "").trim())
      return false;
    const modifiable = resultats.appr(i, e, true);
    if (generale) modifiable.generale = texte;
    else modifiable.disciplines[colonne] = texte;
    return true;
  },
  /** feuilles des disciplines : une colonne par compétence (une colonne ajoutée dans Excel devient une compétence), une case par élève
   *  @param {FeuillesLues} feuilles
   *  @param {ContexteDeLecture} contexte
   *  @returns {void}
   */
  lireDisciplines(feuilles, contexte) {
    for (const [nom, lignes] of Object.entries(feuilles)) {
      if (nom === this.FEUILLE_C || nom === this.FEUILLE_L || nom === this.FEUILLE_A || !lignes) continue;
      this.lireFeuilleDeDiscipline(nom, lignes, contexte);
    }
  },
  /** Une feuille de discipline : la ligne des codes repère les colonnes des compétences, puis une ligne par élève.
   *  @param {string} nom
   *  @param {unknown[][]} lignes
   *  @param {ContexteDeLecture} contexte
   *  @returns {void}
   */
  lireFeuilleDeDiscipline(nom, lignes, contexte) {
    const { parNom, bilan } = contexte;
    const ligneCodes = lignes.findIndex(ligne => ligne && /^code/i.test(String(ligne[0] ?? "").trim()));
    if (ligneCodes < 1) return;
    const tete = lignes[ligneCodes - 1] || [],
      codes = lignes[ligneCodes],
      disc = RES_DISC.find(discipline => ClasseurXlsx.nomFeuille(discipline.n) === nom)?.k || "autre";
    const colonnes = [];
    for (let j = 1; j < Math.max(tete.length, codes.length); j++)
      colonnes[j] = this.competenceDeLaColonne(
        String(codes[j] ?? "").trim(),
        String(tete[j] ?? "").trim(),
        disc,
        contexte
      );
    for (const ligne of lignes.slice(ligneCodes + 1)) {
      if (!ligne || ligne[0] == null || String(ligne[0]).trim() === "") continue;
      const e = parNom.get(rxNorm(ligne[0]));
      if (e) this.relireCasesDeLEleve(e, ligne, colonnes, contexte);
      else bilan.inconnus.add(String(ligne[0]).trim());
    }
  },
  /** La compétence d'une colonne d'une feuille de discipline : retrouvée par son code, ou par son libellé si la colonne
   *  a été ajoutée dans Excel (elle est alors créée au besoin) ; null pour une colonne vide.
   *  @param {string} id
   *  @param {string} lib
   *  @param {string} disc
   *  @param {ContexteDeLecture} contexte
   *  @returns {Competence | null}
   */
  competenceDeLaColonne(id, lib, disc, { R: resultats, donnees, parId, bilan }) {
    const competence = id && parId.get(id);
    if (competence || id || !lib) return competence || null;
    // colonne ajoutée dans Excel
    const existante = donnees.competences.find(
      competence => competence.disc === disc && rxNorm(competence.lib) === rxNorm(lib)
    );
    if (existante) return existante;
    const nouvelle = { id: resultats.id(), disc, dom: "", lib, prog: "", per: [resultats.periodeActuelle()] };
    donnees.competences.push(nouvelle);
    parId.set(nouvelle.id, nouvelle);
    bilan.nouv++;
    return nouvelle;
  },
  /** Reprend les codes d'un élève sur une ligne d'une feuille de discipline (un code inconnu est noté au bilan).
   *  @param {string} e
   *  @param {unknown[]} ligne
   *  @param {Array<Competence | null>} colonnes
   *  @param {ContexteDeLecture} contexte
   *  @returns {void}
   */
  relireCasesDeLEleve(e, ligne, colonnes, { R: resultats, donnees, bilan, auj, code }) {
    colonnes.forEach((competence, j) => {
      if (!competence) return;
      const valeur = code(ligne[j]);
      if (valeur === null) {
        bilan.codes.add(String(ligne[j]).trim());
        return;
      }
      const avant = resultats.codeDe(competence.id, e);
      if (valeur === avant) return;
      donnees.evals[competence.id] ||= {};
      if (valeur) donnees.evals[competence.id][e] = { code: valeur, date: auj };
      else delete donnees.evals[competence.id][e];
      bilan.cases++;
    });
  },
  /** Lit un fichier .xlsx, fusionne son contenu dans les résultats et affiche ce qui a changé.
   *  @param {File} fichier
   *  @param {boolean} auto
   *  @returns {Promise<boolean>}
   */
  async importer(fichier, auto) {
    // lire le classeur : s'il est illisible, on prévient et on ne touche à rien
    let feuilles;
    try {
      feuilles = await lireXlsx(await fichier.arrayBuffer());
    } catch (err) {
      toast(`Classeur des résultats non lu (${esc(/** @type {Error} */ (err).message)}).`, "warn");
      return false;
    }
    const resultats = Resultats,
      bilan = this.appliquer(/** @type {FeuillesLues} */ (feuilles));
    // pendant l'enregistrement, planifier() ne doit pas relancer une réécriture du classeur qu'on vient de lire
    this._import = true;
    try {
      resultats.enregistrer(structuredClone(resultats.donnees()));
    } finally {
      this._import = false;
    }
    // relecture automatique : retenir la date du fichier pour ne pas le relire tant qu'Excel n'y retouche pas
    if (auto) this.retenir(fichier);
    // le message : ce qui a changé, puis ce qui est à vérifier (élèves ou sigles inconnus)
    const parts = this.changementsLus(bilan),
      alertes = this.alertesDeLecture(bilan);
    if (parts.length || alertes.length || !auto) {
      const changements = parts.length ? parts.join(", ") : "rien de nouveau",
        aVerifier = alertes.length ? " À vérifier — " + alertes.join(" ; ") + "." : "";
      toast(
        `Résultats ${auto ? "relus depuis Excel" : "importés"} : ${changements}.${aVerifier}`,
        alertes.length ? "warn" : undefined,
        8000
      );
    }
    // redessiner l'onglet avec les résultats relus
    resultats.rendre();
    return true;
  },
  /** Ce qu'une lecture du classeur a changé, en morceaux de phrase (« 3 cases », « 1 appréciation »…).
   *  @param {BilanDeLecture} bilan
   *  @returns {string[]}
   */
  changementsLus(bilan) {
    const pluriel = (/** @type {number} */ n) => (n > 1 ? "s" : "");
    return /** @type {string[]} */ (
      [
        bilan.cases && `${bilan.cases} case${pluriel(bilan.cases)}`,
        bilan.nouv && `${bilan.nouv} nouvelle${pluriel(bilan.nouv)} compétence${pluriel(bilan.nouv)}`,
        bilan.appr && `${bilan.appr} appréciation${pluriel(bilan.appr)}`,
        bilan.comps && "des libellés ou des périodes",
      ].filter(Boolean)
    );
  },
  /** Ce qu'une lecture du classeur n'a pas compris : élèves inconnus, codes non reconnus.
   *  @param {BilanDeLecture} bilan
   *  @returns {string[]}
   */
  alertesDeLecture(bilan) {
    const pluriel = bilan.inconnus.size > 1 ? "s" : "",
      sigles = this.codes()
        .map(code => code.sigle)
        .join(", ");
    return /** @type {string[]} */ (
      [
        bilan.inconnus.size && `élève${pluriel} inconnu${pluriel} : ${[...bilan.inconnus].slice(0, 4).join(", ")}`,
        bilan.codes.size && `codes non reconnus : ${[...bilan.codes].slice(0, 4).join(", ")} (${sigles})`,
      ].filter(Boolean)
    );
  },
};

ResultatsExcel.declarerPartie(membresDeLaLecture);
