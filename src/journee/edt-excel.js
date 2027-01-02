/* L'emploi du temps et Excel, à la demande (décision D1 du 10 novembre 2026 : Glacis est la seule référence, le fichier
   Excel n'est plus relu tout seul, il sert à importer et à exporter) : la lecture d'un classeur et l'import avec aperçu.
   · IMPORTER (choisirEtImporter, importer, apercu, appliquer) : un classeur au format du modèle (feuilles Semaine type,
     Variantes, Types d'activités) ou une GRILLE (jours en colonnes, plages horaires dans la première colonne : grille).
     L'aperçu montre les différences jour par jour (activités ajoutées, retirées, modifiées) ; rien ne change avant
     « Appliquer ». Chaque créneau reprend l'identifiant du même créneau de Glacis (rapprocher) et garde ce qui n'existe
     que dans Glacis (description, documents joints, rituel rattaché…). Une matière devinée d'après le nom est signalée,
     à confirmer d'un clic. L'import est un geste de Préparer : « Annuler » le défait.
   · EXPORTER : edt-excel-export.js, partie de EdtXlsx (declarerPartie).
   Couche : fonctions (journee/). Emploie le modèle (edt-modele.js : l'écriture passe par EdtDonnees, et son historique
     pour « Annuler »), les listes de créneaux, les niveaux de la classe et le socle (lireXlsx, cheminsXlsx :
     coeur/xlsx-lecture.js).
   Données : lit reglages/emploi-du-temps.xlsx (ou le fichier choisi) ; écrit l'emploi du temps par EdtDonnees.ecrireEdt.
   Accroches : aucune ; la section des Réglages (edt-reglages.js) et Préparer appellent EdtXlsx.
   Pourquoi ainsi : la lecture des feuilles, la grille et l'aperçu sont coupés en étapes. L'objet est écrit en cinq
     fichiers : ici la lecture d'un classeur, le rapprochement et l'import ; à part, la lecture des feuilles du modèle
     (edt-excel-feuilles.js) et l'aperçu (edt-excel-apercu.js), repris à la création de l'objet (sous les 400 lignes
     de code, décembre 2026), la grille (edt-excel-grille.js) et l'export (edt-excel-export.js), ajoutés par
     declarerPartie. */
import { Code } from "../coeur/code-protection.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { ICONES, svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { el, elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { lireXlsx } from "../coeur/xlsx-lecture.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { EMPLOI_DU_TEMPS } from "./code-emploi-du-temps.js";
import { APERCU_DE_L_IMPORT } from "./edt-excel-apercu.js";
import { LECTURE_DES_FEUILLES, TYPES_NOMS } from "./edt-excel-feuilles.js";
import { couleurGardee, diffVide, EDT_XLSX, emploiDuTempsImporte, garderLaPresence } from "./edt-excel-lecture.js";
import { EdtDonnees, iconeRelue, matieresDeGlacis, trierPlan } from "./edt-modele.js";
import { Creneaux } from "./glisser-creneaux.js";
import { declarerLesCouleurs } from "./matieres-des-programmes.js";
import { pictogrammeChoisi, poserLePictogramme } from "./pictogramme-du-creneau.js";
import { presenceEnTexte } from "./presence-en-texte.js";

/** @typedef {import("./edt-excel-lecture.js").LigneDeTableau} LigneDeTableau */
/** @typedef {import("./edt-excel-lecture.js").MatiereImportee} MatiereImportee */
/** Une zone de cases fusionnées : première et dernière lignes, première et dernière colonnes.
 *  @typedef {{ligneDebut: number, ligneFin: number, colonneDebut: number, colonneFin: number}} ZoneFusionnee */
/** Le contenu d'une case d'une feuille (coeur/xlsx-lecture.js). @typedef {string|number|boolean} ValeurDeCase */
/** Les lignes d'une feuille (les cases de chaque ligne), avec ses zones fusionnées.
 *  @typedef {Array<ValeurDeCase[]|undefined> & {fusions?: ZoneFusionnee[]}} LignesDeFeuille */
/** Les feuilles d'un classeur ouvert, par nom. @typedef {Object<string, LignesDeFeuille>} FeuillesDuClasseur */
/** Une colonne d'activité d'un autre niveau (« Activité CE1 ») : sa clé et le nom du niveau.
 *  @typedef {{cle: string, nom: string}} ColonneDeNiveau */
/** Une ligne lue d'une feuille : son numéro (n), ses colonnes (get), les colonnes des autres niveaux, si la feuille n'a pas
 *  de colonne « Avec l'enseignant ».
 *  @typedef {LigneDeTableau & {n: number, niveaux?: ColonneDeNiveau[], sansPresence?: boolean}} LigneLue */
/** Une feuille lue en tableau : ses colonnes par titre, ses lignes, les colonnes des autres niveaux.
 *  @typedef {{colonnes: Object<string, number>, rows: LigneLue[], niveaux?: ColonneDeNiveau[]}} TableauDeFeuille */
/** Une ligne à vérifier : la feuille, le numéro de la ligne (null : toute la feuille), le message.
 *  @typedef {{feuille?: string, n: ?number, message: string}} AlerteDeLecture */
/** La lecture en cours : les lignes à vérifier, les types d'activités (par code) et leurs codes (par nom).
 *  @typedef {{alertes: AlerteDeLecture[], types: Object<string, MatiereImportee>, parNom: Object<string, string>}}
 *  RapportDeLecture */
/** Un créneau lu dans le fichier (_devine : ce que Glacis a deviné, ou presence quand le fichier n'a pas de colonne « Avec
 *  l'enseignant » ; retiré au rapprochement).
 *  @typedef {import("./edt-modele.js").CreneauDuPlan & {_devine?: {type?: boolean, icone?: boolean, presence?: boolean}}}
 *  CreneauImporte */
/** Une période particulière lue : son nom, ses dates, son jour, sa portée et ses créneaux.
 *  @typedef {import("./edt-modele.js").PeriodeParticuliere} VarianteImportee */
/** Un classeur lu : la semaine type (jours), les périodes et les types (null pour une grille), les lignes à vérifier.
 *  @typedef {{version: number, source: string, format?: string, feuille?: string,
 *    jours: Object<string, CreneauImporte[]>, variantes: ?VarianteImportee[], types: ?Object<string, MatiereImportee>,
 *    alertes: AlerteDeLecture[]}} AnalyseDuClasseur */
/** Un emploi du temps : celui du Store « edt » (journee/edt-modele.js), ou celui de l'import, à écrire.
 *  @typedef {import("./edt-modele.js").EmploiDuTemps} EmploiDuTemps */
/** Une activité modifiée par l'import : la nouvelle (s), l'ancienne (a), les champs changés, ce que Glacis a gardé.
 *  @typedef {{activite: CreneauImporte, ancienne: CreneauImporte, champs: string[], garde: boolean}} ModificationLue */
/** Ce que l'import change dans une liste de créneaux.
 *  @typedef {{ajouts: CreneauImporte[], retraits: CreneauImporte[], modifs: ModificationLue[], memes: number}}
 *  ChangementsDUneListe */
/** Une matière qui change : son code (k), elle-même (t), nouvelle ou retirée.
 *  @typedef {{k: string, type: MatiereImportee, nouveau?: boolean, retire?: boolean}} MatiereQuiChange */
/** Les différences entre le fichier et Glacis : jour par jour, les périodes, les matières, les matières devinées.
 *  @typedef {{jours: Array<ChangementsDUneListe & {j: string, total: number}>, variantes: {ajouts: VarianteImportee[],
 *    retraits: VarianteImportee[], modifs: VarianteImportee[]}, types: MatiereQuiChange[],
 *    devines: Array<{activite: CreneauImporte, ou: string}>, format: string, vide?: boolean}} DiffDeLImport */
/** Une plage horaire lue dans une case : son début, et sa fin s'il y en a une. @typedef {{debut: string, fin?: string}} PlageLue */
/** Les membres de EdtXlsx écrits dans ce module (décrits un par un plus bas).
 *  @typedef {{declarerPartie: (partie: object) => void, heure: (valeur: ValeurDeCase|undefined) => ?string,
 *    date: (valeur: ValeurDeCase|undefined) => ?string,
 *    jour: (valeur: ValeurDeCase|undefined) => ?string, analyser: (feuilles: FeuillesDuClasseur) => AnalyseDuClasseur,
 *    lireUnType: (ligneTableau: LigneLue, feuilleTypes: string, rapport: RapportDeLecture) => void,
 *    grilleEntete: (lignes: LignesDeFeuille) => ?{ligneEntete: number, colonnes: Object<string, string>},
 *    grilleColonneHeures: (lignes: LignesDeFeuille, ligneEntete: number, premiere: number) => {colonneHeures: number, max: number},
 *    valeurChamp: (activite: CreneauImporte|undefined, k: string) => unknown,
 *    champsChanges: (premier: CreneauImporte, activite: CreneauImporte) => string[],
 *    lier: (nouveaux: CreneauImporte[], avant: CreneauImporte[]|undefined, lieu: string, diff: ?DiffDeLImport) =>
 *      ChangementsDUneListe,
 *    typesComplets: (texte: Object<string, MatiereImportee>|undefined|null) => Object<string, MatiereImportee>,
 *    rapprocher: (analyse: AnalyseDuClasseur, ancien?: EmploiDuTemps,
 *      options?: {fichier?: string, dossier?: EmploiDuTemps["fichier"] | null}) =>
 *      {e: EmploiDuTemps, diff: DiffDeLImport},
 *    rapprocherVariantes: (e: EmploiDuTemps, ancien: EmploiDuTemps, diff: DiffDeLImport) => void,
 *    rapprocherTypes: (e: EmploiDuTemps, ancien: EmploiDuTemps, diff: DiffDeLImport) => void,
 *    handle: (creer?: boolean) => Promise<?FichierDeLaClasse>, quand: (x: string|number|undefined) => string,
 *    choisirEtImporter: () => Promise<boolean>, choisirFichier: () => Promise<?File>,
 *    importer: (fichier: File, options?: {dossier?: boolean}) => Promise<boolean>,
 *    appliquer: (e: EmploiDuTemps) => Promise<unknown>}} MembresDEdtXlsx */
/** EdtXlsx tel que tout le monde le voit : ses membres, ceux repris de la lecture des feuilles et de l'aperçu, et ceux
 *  que la grille et l'export lui ajoutent (declarerPartie).
 *  @typedef {MembresDEdtXlsx & import("./edt-excel-feuilles.js").MembresDesFeuilles
 *    & import("./edt-excel-apercu.js").MembresDeLApercu & import("./edt-excel-grille.js").MembresDeLaGrille
 *    & import("./edt-excel-export.js").MembresDeLExport} EdtXlsxEntier */

/** Les noms de couleurs reconnus dans la feuille « Types d'activités » (nom → couleur).
 *  @type {Readonly<Record<string, string>>} */
const EDT_COULEURS = Object.freeze({
  bleu: "#2f6fd6",
  "bleu ciel": "#1e9bd7",
  marine: "#1f4e8c",
  turquoise: "#0b8f8f",
  vert: "#2a8f51",
  "vert clair": "#6aa84f",
  orange: "#d9601f",
  rouge: "#d23b3b",
  rose: "#c7486c",
  prune: "#b83c86",
  violet: "#7048c2",
  ocre: "#b07a14",
  marron: "#7a4e2d",
  ardoise: "#56687b",
  gris: "#8a919b",
});
declarerLesCouleurs(EDT_COULEURS);

/* ce que le fichier décrit d'un créneau ; le reste (description, documents joints, rituel rattaché…) n'existe que dans Glacis */
const EDT_CHAMPS_FICHIER = ["debut", "fin", "titre", "type", "icone", "detail", "niveau", "variantesParNiveau", "avec"];
/* « avec » dit en une phrase toute la présence de l'enseignant : ses moments (enseignant) ne se comparent pas à part */
/** Les jours de la semaine type, dans l'ordre des feuilles. */
const EDT_JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
/* un créneau retrouvé dans Glacis : sa matière quand le fichier ne la donne pas (devinée), le pictogramme choisi à la main
   quand le fichier n'en donne pas, puis les champs propres à Glacis (description, documents…) ; rend vrai si des champs de
   Glacis ont été gardés */
/** @param {CreneauImporte} activite @param {CreneauImporte} premier @param {{type?: boolean, icone?: boolean}} typeDevine */
function reprendreDeGlacis(activite, premier, typeDevine) {
  if (typeDevine.type) activite.type = premier.type;
  if (typeDevine.icone) poserLePictogramme(activite, pictogrammeChoisi(premier));
  let garde = false;
  for (const k of Object.keys(premier))
    if (!["id", "variante", "enseignant", ...EDT_CHAMPS_FICHIER].includes(k) && !(k in activite)) {
      /** @type {Record<string, unknown>} */ (activite)[k] = structuredClone(
        premier[/** @type {keyof CreneauImporte} */ (k)]
      ); // recopié sans être lu
      garde = true;
    }
  return garde;
}

/** L'emploi du temps et Excel : lire un classeur (analyser, grille), l'importer avec aperçu (choisirEtImporter,
 *  importer, apercu, appliquer), l'exporter (edt-excel-export.js : classeur, exporter, telecharger).
 *  Vu de partout comme EdtXlsxEntier (avec ses parties) ; « satisfies » vérifie les membres écrits ici, et leur « this »
 *  est l'objet entier. */
const EdtXlsx = /** @type {EdtXlsxEntier} */ (
  /** @satisfies {MembresDEdtXlsx & ThisType<EdtXlsxEntier>} */ ({
    /* la lecture d'un classeur au format du modèle (edt-excel-feuilles.js) et l'aperçu de l'import (edt-excel-apercu.js) */
    ...LECTURE_DES_FEUILLES,
    ...APERCU_DE_L_IMPORT,
    /** Une partie de l'objet écrite dans un autre fichier (edt-excel-export.js : exporter) ajoute ses membres ; elle ne
     *  remplace rien. @param {object} partie */
    declarerPartie(partie) {
      for (const k of Object.keys(partie)) {
        if (Object.hasOwn(this, k))
          throw new Error(`EdtXlsx.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
        /** @type {Record<string, unknown>} */ (this)[k] = /** @type {Record<string, unknown>} */ (partie)[k]; // recopié sans être lu
      }
    },
    /** Lit une heure dans une cellule (nombre Excel ou texte). */
    heure(valeur) {
      if (typeof valeur === "number") {
        const minutes = Math.round((valeur % 1) * 1440);
        return minutes > 0 && minutes < 1440
          ? String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0")
          : null;
      }
      const morceaux = String(valeur ?? "")
        .trim()
        .match(/^(\d{1,2})\s*(?:[:hH.]\s*(\d{1,2})?)?\s*(?:min)?$/);
      if (!morceaux) return null;
      const h = +morceaux[1],
        minutes = +(morceaux[2] || 0);
      return h < 24 && minutes < 60 ? String(h).padStart(2, "0") + ":" + String(minutes).padStart(2, "0") : null;
    },
    /** Lit une date dans une cellule. */
    date(valeur) {
      if (typeof valeur === "number" && valeur > 30000) {
        const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(valeur) * 864e5);
        return date.toISOString().slice(0, 10);
      }
      const texte = String(valeur ?? "").trim();
      let trouve;
      if ((trouve = texte.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/))) {
        const y = trouve[3].length === 2 ? 2000 + +trouve[3] : +trouve[3];
        return `${y}-${String(trouve[2]).padStart(2, "0")}-${String(trouve[1]).padStart(2, "0")}`;
      }
      if ((trouve = texte.match(/^(\d{4})-(\d{2})-(\d{2})/))) return `${trouve[1]}-${trouve[2]}-${trouve[3]}`;
      return null;
    },
    /** Lit un nom de jour dans une cellule. */
    jour(valeur) {
      const texte = texteDeRecherche(valeur);
      if (!texte) return null;
      if (/^tous|^chaque/.test(texte)) return "tous";
      return (
        ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"].find(j => j.startsWith(texte.slice(0, 3))) || null
      );
    },
    /* ---------- LIRE UN CLASSEUR : le modèle de Glacis, sinon une grille ---------- */
    analyser(feuilles) {
      if (Object.keys(feuilles).some(cle => /semaine/.test(texteDeRecherche(cle))))
        return { ...this.analyserFeuilles(feuilles), format: "liste" };
      const analyse = this.analyserGrille(feuilles);
      if (analyse) return analyse;
      throw new Error(
        "ni feuille « Semaine type » ni grille d'emploi du temps (les jours en colonnes, les horaires dans la première colonne)"
      );
    },
    /* une ligne de la feuille « Types d'activités » : son nom, sa couleur et son icône (alerte si elles sont inconnues) */
    lireUnType(ligneTableau, feuilleTypes, rapport) {
      const types = rapport.types,
        parNom = rapport.parNom;
      const nom = String(ligneTableau.get("type")).trim();
      if (!nom) return;
      const code = TYPES_NOMS[texteDeRecherche(nom)] || "x-" + texteDeRecherche(nom).replace(/ /g, "-");
      const couleurNom = texteDeRecherche(ligneTableau.get("couleur")).replace(/ +/g, " "),
        brut = String(ligneTableau.get("couleur")).trim();
      const couleurHex =
        EDT_COULEURS[couleurNom] || (/^#?[0-9a-f]{6}$/i.test(brut) ? "#" + brut.replace("#", "") : null);
      if (brut && !couleurHex)
        rapport.alertes.push({ feuille: feuilleTypes, n: ligneTableau.n, message: `couleur inconnue « ${brut} »` });
      const iconeTexte = String(ligneTableau.get("icone")).trim();
      if (iconeTexte && !ICONES[iconeTexte])
        rapport.alertes.push({
          feuille: feuilleTypes,
          n: ligneTableau.n,
          message: `icône inconnue « ${iconeTexte} »`,
        });
      types[code] = {
        nom,
        icone: ICONES[iconeTexte] ? iconeRelue(code, iconeTexte) : types[code]?.icone || "etoile",
        ...couleurGardee(couleurHex, types[code]),
      };
      parNom[texteDeRecherche(nom)] = code;
    },
    /* ---------- UNE GRILLE : les jours en colonnes (lecture des cases et des plages : edt-excel-grille.js) ---------- */
    /* la ligne des jours (dans les 40 premières) : au moins deux colonnes portent un nom de jour ; {ligneEntete, colonnes}, ou null */
    grilleEntete(lignes) {
      /** Dit si le texte est un nom de jour. */
      const jourSeul = (/** @type {ValeurDeCase} */ texte) => {
        if (typeof texte !== "string") return null;
        const normalise = texteDeRecherche(texte);
        return EDT_JOURS.find(j => normalise === j || normalise.startsWith(j + " ")) || null;
      };
      let ligneEntete = -1,
        colonnesDeLEntete = /** @type {Object<string, string>} */ ({});
      for (let numeroLigne = 0; numeroLigne < Math.min(lignes.length, 40) && ligneEntete < 0; numeroLigne++) {
        const colonnes = /** @type {Object<string, string>} */ ({});
        (lignes[numeroLigne] || []).forEach((cellule, i) => {
          const j = jourSeul(cellule);
          if (j && !Object.values(colonnes).includes(j)) colonnes[i] = j;
        });
        if (Object.keys(colonnes).length >= 2) {
          ligneEntete = numeroLigne;
          colonnesDeLEntete = colonnes;
        }
      }
      return ligneEntete < 0 ? null : { ligneEntete, colonnes: colonnesDeLEntete };
    },
    /* la colonne des horaires, avant la première colonne de jour : celle qui a le plus de plages lisibles ; colonneHeures = -1 sinon */
    grilleColonneHeures(lignes, ligneEntete, premiere) {
      let colonneHeures = -1,
        max = 0;
      for (let colonne = 0; colonne < premiere; colonne++) {
        let n = 0;
        for (let numeroLigne = ligneEntete + 1; numeroLigne < lignes.length; numeroLigne++)
          if (this.plage(lignes[numeroLigne]?.[colonne])) n++;
        if (n > max) {
          max = n;
          colonneHeures = colonne;
        }
      }
      return { colonneHeures, max };
    },

    /* ---------- RAPPROCHER : l'emploi du temps lu et celui de Glacis ----------
     Rend {e, diff} : e est l'emploi du temps à écrire ; une grille ne décrit que la semaine type (périodes particulières
     et matières de Glacis gardées). Pour chaque créneau retrouvé (Creneaux.ids) : matière et icône de Glacis si le
     fichier ne les donne pas, champs propres à Glacis gardés ; diff liste, jour par jour, ajouts, retraits, modifications. */
    valeurChamp(activite, k) {
      if (k === "avec") return activite ? presenceEnTexte(activite, niveauxClasse()) : "";
      if (k === "icone") return pictogrammeChoisi(activite);
      const valeur = activite?.[/** @type {keyof CreneauImporte} */ (k)];
      if (k !== "variantesParNiveau") return valeur ?? "";
      return valeur && Object.keys(valeur).length ? JSON.stringify(valeur) : "";
    },
    champsChanges(premier, activite) {
      return EDT_CHAMPS_FICHIER.filter(champ => this.valeurChamp(premier, champ) !== this.valeurChamp(activite, champ));
    },
    /** Rapproche les créneaux importés de ceux qui existent déjà (ajoutés, retirés, modifiés). */
    lier(nouveaux, avant, lieu, diff) {
      avant = (avant || []).filter(premier => premier && typeof premier === "object");
      Creneaux.ids(nouveaux, avant);
      const parId = new Map(avant.filter(premier => premier.id).map(premier => [premier.id, premier]));
      const resultat = /** @type {ChangementsDUneListe} */ ({ ajouts: [], retraits: [], modifs: [], memes: 0 });
      for (const activite of nouveaux) {
        const premier = parId.get(activite.id),
          typeDevine = activite._devine || {};
        delete activite._devine;
        if (!premier) {
          resultat.ajouts.push(activite);
          if (typeDevine.type) diff?.devines.push({ activite, ou: lieu });
          continue;
        }
        const garde = reprendreDeGlacis(activite, premier, typeDevine);
        garderLaPresence(activite, premier, typeDevine.presence);
        const colonneHeures = this.champsChanges(premier, activite);
        if (colonneHeures.length) resultat.modifs.push({ activite, ancienne: premier, champs: colonneHeures, garde });
        else resultat.memes++;
      }
      resultat.retraits = avant.filter(premier => !nouveaux.some(activite => activite.id === premier.id));
      return resultat;
    },
    /** Complète les types d'activité avec ceux de base. */
    typesComplets(texte) {
      const complets = /** @type {Object<string, MatiereImportee>} */ ({});
      for (const [k, type] of Object.entries(matieresDeGlacis())) complets[k] = { ...type };
      for (const [k, { nom, icone, couleur }] of Object.entries(texte || {}))
        complets[k] = {
          nom,
          icone: icone && iconeRelue(k, icone),
          ...(couleur ? { couleur: String(couleur).toLowerCase() } : {}),
        };
      return complets;
    },
    /** Compare l'emploi du temps importé à l'actuel et dresse la liste des différences. */
    rapprocher(
      analyse,
      ancien = /** @type {EmploiDuTemps} */ (Store.get("edt")),
      { fichier = "", dossier = null } = {}
    ) {
      const grille = analyse.format === "grille",
        e = emploiDuTempsImporte(analyse, ancien, grille, fichier, dossier);
      const diff = /** @type {DiffDeLImport} */ ({
        jours: [],
        variantes: { ajouts: [], retraits: [], modifs: [] },
        types: [],
        devines: [],
        format: /** @type {NonNullable<EmploiDuTemps["importe"]>} */ (e.importe).format,
      });
      for (const j of EDT_JOURS.filter(j => e.jours[j] || ancien.jours?.[j])) {
        const nouveaux = e.jours[j] || [],
          resultat = this.lier(nouveaux, ancien.jours?.[j], j, diff);
        if (e.jours[j]) e.jours[j] = trierPlan(nouveaux);
        diff.jours.push({ j, ...resultat, total: nouveaux.length });
      }
      if (!grille) {
        this.rapprocherVariantes(e, ancien, diff);
        this.rapprocherTypes(e, ancien, diff);
      }
      diff.vide = diffVide(diff);
      return { e, diff };
    },
    /* les périodes particulières : retrouvées par nom, jour, dates et portée (ou seulement nom et jour), puis comparées */
    rapprocherVariantes(e, ancien, diff) {
      const avec = [...(ancien.variantes || [])],
        cle = (/** @type {VarianteImportee} */ variante) => [variante.du, variante.au, variante.portee].join("|"),
        memes = (/** @type {VarianteImportee} */ x, /** @type {VarianteImportee} */ variante) =>
          x.nom === variante.nom && x.jour === variante.jour;
      for (const variante of /** @type {VarianteImportee[]} */ (e.variantes)) {
        const k = avec.findIndex(existante => memes(existante, variante) && cle(existante) === cle(variante)),
          rangAncien = k >= 0 ? k : avec.findIndex(existante => memes(existante, variante)),
          premier = rangAncien >= 0 ? avec.splice(rangAncien, 1)[0] : null;
        const resultat = this.lier(variante.creneaux, premier?.creneaux, /** @type {string} */ (variante.nom), null);
        if (!premier) diff.variantes.ajouts.push(variante);
        else if (
          cle(premier) !== cle(variante) ||
          resultat.ajouts.length ||
          resultat.retraits.length ||
          resultat.modifs.length
        )
          diff.variantes.modifs.push(variante);
      }
      diff.variantes.retraits = avec;
    },
    /* les types d'activités ajoutés, changés ou retirés */
    rapprocherTypes(e, ancien, diff) {
      const typesAvant = this.typesComplets(ancien.types),
        typesApres = this.typesComplets(e.types);
      for (const [k, type] of Object.entries(typesApres))
        if (JSON.stringify(type) !== JSON.stringify(typesAvant[k]))
          diff.types.push({ k, type, nouveau: !typesAvant[k] });
      for (const k of Object.keys(typesAvant))
        if (!typesApres[k]) diff.types.push({ k, type: typesAvant[k], retire: true });
    },
    /* ---------- IMPORTER ---------- */
    async handle(creer) {
      if (!Store.dir) return null;
      try {
        return await (await Store.sousDossier(["reglages"], !!creer)).getFileHandle(EDT_XLSX, { create: !!creer });
      } catch {
        return null;
      }
    },
    /** Dit à quelles périodes la modification s'applique. */
    quand(x) {
      return x
        ? new Date(x).toLocaleString("fr-FR", {
            weekday: "long",
            day: "numeric",
            month: "long",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "";
    },
    /* « Importer depuis Excel… » : le fichier du dossier (reglages/emploi-du-temps.xlsx) ou un autre, puis l'aperçu */
    async choisirEtImporter() {
      const h = await this.handle();
      let fichier = null,
        dossier = false;
      const fichierDisque = h ? await h.getFile().catch(() => null) : null;
      if (fichierDisque?.size) {
        const reponse = await DialogueProtege.ouvrir(
          html`<h3>Importer un emploi du temps</h3>
        <p class="small">Glacis lit le classeur, puis montre ce qui changerait avant d'appliquer quoi que ce soit.</p>
        <div class="sourceFichierImport"><button class="btn actionPrincipale" data-fichier-dossier>${svg("excel")}<span>\
<b>Le fichier du dossier</b>\
<small>Glacis/reglages/${EDT_XLSX} · modifié ${this.quand(fichierDisque.lastModified)}</small></span></button>
          <button class="btn" data-choix-autre-fichier>${svg("dossier")}<span><b>Un autre fichier…</b>\
<small>Le modèle de Glacis ou une grille (jours en colonnes)</small></span></button></div>
        <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button></div>`,
          (/** @type {HTMLElement} */ dialogue, /** @type {(reponse: "d"|"a"|null) => void} */ fermer) => {
            elementExige("[data-fichier-dossier]", dialogue).onclick = () => fermer("d");
            elementExige("[data-choix-autre-fichier]", dialogue).onclick = () => fermer("a");
            elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
            setTimeout(() => elementExige("[data-fichier-dossier]", dialogue).focus(), 30);
          }
        );
        if (!reponse) return false;
        if (reponse === "d") {
          fichier = fichierDisque;
          dossier = true;
        }
      }
      if (!fichier) fichier = await this.choisirFichier();
      if (!fichier) return false;
      return this.importer(fichier, { dossier });
    },
    /** Fait choisir le fichier Excel à importer. */
    choisirFichier() {
      if (EnLigne.reservee("fichier")) return Promise.resolve(null); // ce champ, hors de la page, échappe au garde-fou commun
      return new Promise(resoudre => {
        const champFichier = el("input", { type: "file", accept: ".xlsx" });
        champFichier.onchange = () => resoudre(/** @type {FileList} */ (champFichier.files)[0] || null);
        champFichier.addEventListener("cancel", () => resoudre(null));
        champFichier.click();
      });
    },
    /* lit le fichier, montre l'aperçu ; rend true si l'import a été appliqué */
    async importer(fichier, { dossier = false } = {}) {
      let analyse;
      try {
        analyse = this.analyser(/** @type {FeuillesDuClasseur} */ (await lireXlsx(await fichier.arrayBuffer())));
      } catch (err) {
        toast(
          `Emploi du temps : fichier Excel non lu (${/** @type {Error} */ (err).message}). Rien n'a changé.`,
          "warn"
        );
        return false;
      }
      const { e, diff } = this.rapprocher(analyse, Store.get("edt"), {
        fichier: fichier.name,
        dossier: dossier ? { nom: fichier.name, modif: fichier.lastModified, taille: fichier.size } : null,
      });
      if (!(await this.apercu(e, diff, fichier))) return false;
      if (!(await Code.exiger(EMPLOI_DU_TEMPS))) return false;
      await this.appliquer(e);
      return true;
    },
    /* écrit l'emploi du temps importé : un geste (« Annuler » le défait) ; une journée déjà commencée garde son déroulé */
    appliquer(e) {
      return /** @type {import("./edt-modele.js").HistoriqueDesPlans} */ (EdtDonnees.historique).lot(
        "Import du fichier Excel",
        async () => {
          const avant = EdtDonnees.avantChangement();
          EdtDonnees.ecrireEdt(e); // Journée, Préparer, calendrier, minuteur et Réglages suivent (⚓ edt:change)
          return EdtDonnees.figer(avant, "journée commencée avant l'import du fichier Excel");
        }
      );
    },
  })
);

export { EDT_COULEURS, EDT_JOURS, EdtXlsx };
