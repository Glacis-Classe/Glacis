/* L'emploi du temps et Excel, lecture d'un classeur au FORMAT DU MODÈLE (feuilles Semaine type, Variantes, Types
   d'activités) : les colonnes repérées par leur titre, les types d'activités (nom, couleur, icône), chaque créneau
   (matière et icône devinées quand le fichier ne les donne pas, activités des autres niveaux), les périodes
   particulières, les chevauchements signalés. Une ligne de « Types d'activités » (lireUnType) reste dans edt-excel.js,
   avec les noms de couleurs qu'elle reconnaît (EDT_COULEURS, offert à Préparer).
   Couche : fonctions (journee/). Membres de EdtXlsx (edt-excel.js), qui les reprend à sa création ; emploie la lecture
     des lignes (edt-excel-lecture.js), le modèle (edt-modele.js : devinerType, TYPES_BASE), les niveaux de la classe
     et le socle.
   Données : aucune ; lit les lignes d'un classeur déjà ouvert par edt-excel.js.
   Accroches : aucune.
   Pourquoi ainsi : la lecture des feuilles du modèle forme un tout ; à part, elle garde edt-excel.js sous les 400
     lignes de code (décembre 2026). Ses membres restent ceux de EdtXlsx : qui importe edt-excel.js les a tous, comme
     avant. */
import { ICONES } from "../coeur/icones.js";
import { minutesDepuisMinuit, texteDeRecherche } from "../coeur/temps.js";
import { NIVEAUX, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { defautDeLaLigne, defautDeLaVariante, ligneInactive } from "./edt-excel-lecture.js";
import { devinerType, TYPES_BASE } from "./edt-modele.js";
import { pictogrammeChoisi } from "./pictogramme-du-creneau.js";
import { avecPourToutLeCreneau, partagerLesPresences, presenceDuTexte } from "./presence-en-texte.js";

/** @typedef {import("./edt-excel.js").EdtXlsxEntier} EdtXlsxEntier */
/** @typedef {import("./edt-excel.js").LignesDeFeuille} LignesDeFeuille */
/** @typedef {import("./edt-excel.js").FeuillesDuClasseur} FeuillesDuClasseur */
/** @typedef {import("./edt-excel.js").LigneLue} LigneLue */
/** @typedef {import("./edt-excel.js").TableauDeFeuille} TableauDeFeuille */
/** @typedef {import("./edt-excel.js").RapportDeLecture} RapportDeLecture */
/** @typedef {import("./edt-excel.js").AlerteDeLecture} AlerteDeLecture */
/** @typedef {import("./edt-excel.js").CreneauImporte} CreneauImporte */
/** @typedef {import("./edt-excel.js").VarianteImportee} VarianteImportee */
/** @typedef {import("./edt-excel.js").AnalyseDuClasseur} AnalyseDuClasseur */
/** Les membres de EdtXlsx écrits dans ce module (décrits un par un plus bas).
 *  @typedef {{tableau: (lignes: LignesDeFeuille) => TableauDeFeuille,
 *    analyserFeuilles: (feuilles: FeuillesDuClasseur) => AnalyseDuClasseur,
 *    lireTypes: (feuilles: FeuillesDuClasseur, feuilleTypes: string|undefined, rapport: RapportDeLecture) => void,
 *    lireCreneau: (ligneTableau: LigneLue, feuille: string|undefined, rapport: RapportDeLecture) => ?CreneauImporte,
 *    lireLesNiveaux: (ligneTableau: LigneLue, creneau: CreneauImporte, feuille: string|undefined,
 *      rapport: RapportDeLecture) => void,
 *    lireLaPresence: (ligneTableau: LigneLue, creneau: CreneauImporte, feuille: string|undefined,
 *      rapport: RapportDeLecture) => void,
 *    lireSemaineType: (feuilles: FeuillesDuClasseur, feuilleSemaine: string, rapport: RapportDeLecture) =>
 *      Object<string, CreneauImporte[]>,
 *    lireVariantes: (feuilles: FeuillesDuClasseur, feuilleVariantes: string|undefined, rapport: RapportDeLecture) =>
 *      VarianteImportee[],
 *    chevauchements: (jours: Object<string, CreneauImporte[]>, fichier: string|undefined, alertes: AlerteDeLecture[]) =>
 *      void}} MembresDesFeuilles */

/** Les noms de matières reconnus dans le fichier (nom écrit, sans accent ni majuscule → type d'activité de Glacis).
 *  @type {Object<string, string>} */
const TYPES_NOMS = {
  rituel: "rituel",
  francais: "francais",
  maths: "maths",
  mathematiques: "maths",
  eps: "eps",
  anglais: "anglais",
  musique: "musique",
  "education musicale": "musique",
  arts: "arts",
  "arts plastiques": "arts",
  "questionner le monde": "qlm",
  emc: "emc",
  pause: "pause",
};

/** La lecture d'un classeur au format du modèle (membres de EdtXlsx) ; « satisfies » vérifie les membres, et leur
 *  « this » est EdtXlsx entier. */
const LECTURE_DES_FEUILLES = /** @type {MembresDesFeuilles} */ (
  /** @satisfies {MembresDesFeuilles & ThisType<EdtXlsxEntier>} */ ({
    /* repère les colonnes par leur titre (l'ordre des colonnes n'a pas d'importance) */
    tableau(lignes) {
      const ligneEntete = lignes.findIndex(
        ligne => ligne && ligne.filter(cellule => cellule !== "" && cellule != null).length >= 2
      );
      if (ligneEntete < 0) return { colonnes: {}, rows: [] };
      const colonnes = /** @type {Object<string, number>} */ ({}),
        entetes = /** @type {string[]} */ ([]);
      (lignes[ligneEntete] || []).forEach((titre, i) => {
        const n = texteDeRecherche(titre),
          k = n.split(" ")[0];
        entetes[i] = String(titre ?? "");
        if (n && !(n in colonnes)) colonnes[n] = i;
        if (k && !(k in colonnes)) colonnes[k] = i;
      });
      const rows = /** @type {LigneLue[]} */ ([]);
      for (let numeroLigne = ligneEntete + 1; numeroLigne < lignes.length; numeroLigne++) {
        const ligne = lignes[numeroLigne];
        if (!ligne || !ligne.some(cellule => cellule !== "" && cellule != null)) continue;
        rows.push({
          n: numeroLigne + 1,
          get: k => (colonnes[k] == null ? "" : (ligne[colonnes[k]] ?? "")),
          sansPresence: !("avec" in colonnes),
        });
      }
      /* colonnes du second niveau : « Activité CE1 », « Détail CE1 »… */
      const niveaux = [
        ...new Set(
          /** @type {string[]} */ (
            entetes.map(entete => texteDeRecherche(entete).match(/^activite (.+)$/)?.[1]).filter(Boolean)
          )
        ),
      ].map(nomMinuscule => ({
        cle: nomMinuscule,
        nom: NIVEAUX.find(niveau => texteDeRecherche(niveau) === nomMinuscule) || nomMinuscule.toUpperCase(),
      }));
      return { colonnes, rows, niveaux };
    },
    /* un créneau lu porte _devine ({type, icone}) quand sa matière ou son icône n'est pas écrite dans le fichier (retiré par rapprocher) */
    analyserFeuilles(feuilles) {
      const trouver = (/** @type {RegExp} */ motif) =>
        Object.keys(feuilles).find(cle => motif.test(texteDeRecherche(cle)));
      const feuilleSemaine = trouver(/semaine/),
        feuilleVariantes = trouver(/variante/),
        feuilleTypes = trouver(/^types?\b/);
      if (!feuilleSemaine) throw new Error("feuille « Semaine type » introuvable");
      /* la lecture en cours : les alertes (feuille, ligne, message), les types d'activités et leurs noms */
      const rapport = { alertes: [], types: {}, parNom: {} };
      this.lireTypes(feuilles, feuilleTypes, rapport);
      const jours = this.lireSemaineType(feuilles, feuilleSemaine, rapport);
      const variantes = this.lireVariantes(feuilles, feuilleVariantes, rapport);
      return { version: 2, source: "xlsx", jours, variantes, types: rapport.types, alertes: rapport.alertes };
    },
    /* les types d'activités : ceux de base, complétés ou renommés par la feuille « Types d'activités » (fT) */
    lireTypes(feuilles, feuilleTypes, rapport) {
      const types = rapport.types,
        parNom = rapport.parNom;
      for (const [k, type] of Object.entries(TYPES_BASE)) types[k] = { nom: type.nom, icone: type.icone };
      Object.entries(types).forEach(([cle, type]) => (parNom[texteDeRecherche(type.nom)] = cle));
      if (feuilleTypes)
        for (const ligneTableau of this.tableau(feuilles[feuilleTypes]).rows)
          this.lireUnType(ligneTableau, feuilleTypes, rapport);
    },
    /* une ligne de la semaine type ou des variantes (feuille f) : le créneau, ou null (alerte notée) */
    lireCreneau(ligneTableau, feuille, rapport) {
      // lignes inutilisables (sans nom, heure illisible, fin qui n'est pas après le début) : alerte notée et ligne écartée
      const debut = this.heure(ligneTableau.get("debut")),
        fin = this.heure(ligneTableau.get("fin")),
        titre = String(ligneTableau.get("activite")).trim();
      const defaut = defautDeLaLigne(ligneTableau, debut, fin, titre);
      if (defaut) {
        rapport.alertes.push({ feuille: feuille, n: ligneTableau.n, message: defaut });
        return null;
      }
      // type : celui du tableau s'il est connu, sinon deviné d'après le titre (alerte si le type écrit est inconnu)
      const nomType = String(ligneTableau.get("type")).trim(),
        typeDevine = devinerType(titre),
        connu = nomType ? rapport.parNom[texteDeRecherche(nomType)] || TYPES_NOMS[texteDeRecherche(nomType)] : null;
      if (nomType && !connu)
        rapport.alertes.push({
          feuille: feuille,
          n: ligneTableau.n,
          message: `type inconnu « ${nomType} » : type deviné d'après le nom`,
        });
      const type = connu || typeDevine,
        tDevine = !connu;
      // une icône écrite dans le tableau : gardée si elle n'est pas celle que Glacis donne de lui-même à ce titre
      const iconeTexte = String(ligneTableau.get("icone")).trim(),
        icone = pictogrammeChoisi({ titre, type, icone: iconeTexte });
      if (iconeTexte && !ICONES[iconeTexte])
        rapport.alertes.push({ feuille: feuille, n: ligneTableau.n, message: `icône inconnue « ${iconeTexte} »` });
      // _devine marque ce que Glacis a deviné (type, icône) faute de valeur reconnue dans le fichier
      const creneau = /** @type {CreneauImporte} */ ({
        debut,
        fin,
        titre,
        type,
        ...(icone ? { icone } : {}),
        detail: String(ligneTableau.get("detail") ?? "").trim(),
      });
      if (tDevine || !ICONES[iconeTexte] || ligneTableau.sansPresence)
        creneau._devine = { type: tDevine, icone: !ICONES[iconeTexte], presence: ligneTableau.sansPresence };
      this.lireLesNiveaux(ligneTableau, creneau, feuille, rapport);
      return creneau;
    },
    /* ce qui dépend des niveaux : activité et détail de chaque niveau (cours double), qui est avec l'enseignant, et le
     niveau du créneau (vide, « tous » ou « classe » : toute la classe ; alerte s'il est inconnu) */
    lireLesNiveaux(ligneTableau, creneau, feuille, rapport) {
      // cours double : activité et détail propres à chaque niveau
      for (const colonneNiveau of ligneTableau.niveaux || []) {
        const texteNiveau = String(ligneTableau.get("activite " + colonneNiveau.cle) ?? "").trim();
        if (texteNiveau)
          (creneau.variantesParNiveau ||= {})[colonneNiveau.nom] = {
            titre: texteNiveau,
            detail: String(ligneTableau.get("detail " + colonneNiveau.cle) ?? "").trim(),
          };
      }
      this.lireLaPresence(ligneTableau, creneau, feuille, rapport);
      // niveau du créneau ; vide, « tous » ou « classe » : pour toute la classe
      const niveauTexte = texteDeRecherche(ligneTableau.get("niveau"));
      if (niveauTexte && !/deux|tous|ensemble|classe/.test(niveauTexte)) {
        const niveau = NIVEAUX.find(nomNiveau => texteDeRecherche(nomNiveau) === niveauTexte);
        if (niveau) creneau.niveau = niveau;
        else
          rapport.alertes.push({
            feuille: feuille,
            n: ligneTableau.n,
            message: `niveau inconnu « ${ligneTableau.get("niveau")} » (CP, CE1… ou vide pour toute la classe)`,
          });
      }
    },
    /* « Avec l'enseignant » : tous, un niveau, « autonomie », ou les relais (« CP jusqu'à 9 h 20, puis CE1 ») ; alerte quand
     la phrase n'est pas comprise */
    lireLaPresence(ligneTableau, creneau, feuille, rapport) {
      const ecrit = String(ligneTableau.get("avec") ?? "").trim(),
        avec = avecPourToutLeCreneau(texteDeRecherche(ecrit));
      if (!ecrit) return;
      if (avec) {
        creneau.avec = avec;
        return;
      }
      const enseignant = presenceDuTexte(ecrit, creneau, niveauxClasse());
      if (enseignant) creneau.enseignant = enseignant;
      else
        rapport.alertes.push({
          feuille,
          n: ligneTableau.n,
          message: `« Avec l'enseignant » non compris : « ${ecrit} » (exemples : CP, autonomie, CP jusqu'à 9 h 20, puis CE1)`,
        });
    },
    /* la feuille « Semaine type » (fS) : les créneaux de chaque jour */
    lireSemaineType(feuilles, feuilleSemaine, rapport) {
      const jours = /** @type {Object<string, CreneauImporte[]>} */ ({});
      const tableauSemaine = this.tableau(feuilles[feuilleSemaine]);
      for (const ligneTableau of tableauSemaine.rows) {
        ligneTableau.niveaux = tableauSemaine.niveaux;
        const j = this.jour(ligneTableau.get("jour"));
        if (!j || j === "tous") {
          rapport.alertes.push({
            feuille: feuilleSemaine,
            n: ligneTableau.n,
            message: `jour illisible (« ${ligneTableau.get("jour")} »)`,
          });
          continue;
        }
        const creneau = this.lireCreneau(ligneTableau, feuilleSemaine, rapport);
        if (creneau) (jours[j] ||= []).push(creneau);
      }
      for (const j of Object.keys(jours)) jours[j] = partagerLesPresences(jours[j]);
      this.chevauchements(jours, feuilleSemaine, rapport.alertes);
      if (!Object.keys(jours).length) throw new Error("aucune activité lisible dans « Semaine type »");
      return jours;
    },
    /* la feuille « Variantes » (fV), facultative : les périodes particulières, créneaux regroupés par période */
    lireVariantes(feuilles, feuilleVariantes, rapport) {
      // chaque ligne de « Variantes » est un créneau ; les lignes de mêmes nom, dates, jour et portée forment une variante
      const groupes = /** @type {Object<string, VarianteImportee>} */ ({});
      const tableauVariantes = feuilleVariantes ? this.tableau(feuilles[feuilleVariantes]) : { rows: [], niveaux: [] };
      for (const ligneTableau of tableauVariantes.rows) {
        ligneTableau.niveaux = tableauVariantes.niveaux;
        if (ligneInactive(ligneTableau)) continue;
        // nom (« Variante » si vide), dates (« Au » vaut « Du » si vide) et jour ; date ou jour illisible : alerte et ligne écartée
        const nom = String(ligneTableau.get("variante")).trim() || "Variante",
          debutPeriode = this.date(ligneTableau.get("du")),
          finPeriode = this.date(ligneTableau.get("au")) || debutPeriode,
          jour = this.jour(ligneTableau.get("jour"));
        // la fin vaut le début quand « Au » est vide : elle n'est illisible que si « Du » l'est (vu en premier)
        const defaut = defautDeLaVariante(ligneTableau, debutPeriode, /** @type {string} */ (finPeriode), jour);
        if (defaut) {
          rapport.alertes.push({ feuille: feuilleVariantes, n: ligneTableau.n, message: defaut });
          continue;
        }
        // portée « journée entière » : la variante remplace toute la journée ; sinon, seulement les créneaux qu'elle chevauche
        const portee = /journee|entiere|tout/.test(texteDeRecherche(ligneTableau.get("portee")))
          ? "journee"
          : "creneaux";
        const creneau = this.lireCreneau(ligneTableau, feuilleVariantes, rapport);
        if (!creneau) continue;
        // le créneau rejoint sa variante, créée à sa première ligne
        const k = [nom, debutPeriode, finPeriode, jour, portee].join("|");
        /* les dates et le jour sont lisibles ici (sinon la ligne est écartée plus haut) */
        (groupes[k] ||= /** @type {VarianteImportee} */ ({
          nom,
          du: debutPeriode,
          au: finPeriode,
          jour,
          portee,
          creneaux: [],
        })).creneaux.push(creneau);
      }
      // les créneaux de chaque variante sont rangés par heure de début
      const variantes = Object.values(groupes);
      for (const variante of variantes)
        variante.creneaux = partagerLesPresences(variante.creneaux).sort(
          (premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut)
        );
      return variantes;
    },

    /* chevauchements : seulement entre créneaux d'un même fil (un créneau d'un niveau peut recouvrir un créneau de toute la classe) */
    chevauchements(jours, fichier, alertes) {
      const premierNiveau = niveauxClasse()[0],
        fil = (/** @type {CreneauImporte} */ activite) =>
          !activite.niveau || activite.niveau === premierNiveau ? "" : activite.niveau;
      for (const [j, ligne] of Object.entries(jours)) {
        ligne.sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut));
        for (const k of new Set(ligne.map(fil))) {
          const memeNiveau = ligne.filter(activite => fil(activite) === k);
          for (let i = 1; i < memeNiveau.length; i++)
            if (minutesDepuisMinuit(memeNiveau[i].debut) < minutesDepuisMinuit(memeNiveau[i - 1].fin))
              alertes.push({
                feuille: fichier,
                n: null,
                message: `${j}${k ? " (" + k + ")" : ""} : « ${memeNiveau[i - 1].titre} » et « ${memeNiveau[i].titre} » se chevauchent`,
              });
        }
      }
    },
  })
);

export { TYPES_NOMS, LECTURE_DES_FEUILLES };
